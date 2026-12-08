/**
 * server.js — Especialista de Soporte V1 backend (DOM-19)
 *
 * Same pattern as Comercial V1 (DOM-15) and Aura: Node + Express,
 * static frontend served from ../public, Gemini free tier via
 * GEMINI_API_KEY from process.env (server/.env, never committed,
 * never sent to the browser).
 *
 * This backend serves INBOUND post-delivery support: a client who
 * already bought and was delivered arrives with a problem. It is
 * NOT outbound prospection. Routes:
 *
 *   GET  /api/health        — { status, gemini, model }
 *   GET  /api/catalog       — business 1 + hours + services + support
 *   GET  /api/catalogs      — both businesses
 *   POST /api/chat          — inbound chat: rule-based reply always
 *                              works (200); Gemini refines the wording
 *                              when configured; rules fallback if the
 *                              Gemini call fails (never breaks the demo)
 *   POST /api/ticket        — create a ticket (201)
 *   GET  /api/tickets       — seeded + created tickets
 *   GET  /api/tickets/:id   — one ticket
 *   POST /api/triage        — classify a ticket (type, severity,
 *                              urgency, priority, SLA due)
 *   POST /api/diagnose      — diagnosis flow (info checklist +
 *                              reproduce steps)
 *   POST /api/resolve       — guided fix or escalation to a human
 *   POST /api/followup      — confirm resolution + satisfaction
 *   POST /api/recheck       — schedule a day-30 recheck (201)
 *   GET  /api/rechecks      — pending rechecks
 *   POST /api/feedback      — feedback entry to Cerebro Digital (201)
 *   GET  /api/feedback      — feedback entries
 *   GET  /api/templates     — the 5 message templates EN/ES
 *   GET  /api/metricas      — support metrics panel
 *
 * How /api/chat works: the rule-based engine (soporte.js) composes
 * the reply first — from the ticket context and the message
 * classification — so every fact in the reply comes from the
 * catalogue and the ticket, never from the model. Gemini then
 * refines the wording in the client's language, guided by the rule
 * reply and the catalogue as ground truth. If Gemini is not
 * configured the endpoint still answers 200 with the rule-based
 * reply, so the demo never breaks. If the Gemini call itself fails
 * the endpoint falls back to the rule-based reply for the same
 * reason. Pass { "rules": true } to get the rule-based reply
 * without Gemini.
 *
 * The Gemini model is GEMINI_MODEL in env (default
 * 'gemini-flash-lite-latest', same as Aura/DOM-06/DOM-15); the
 * Supervisor confirms the exact model at deploy time. The live call
 * is verified at deploy, when the Supervisor recovers the Gemini
 * API key in AI Studio and sets it in the Render env — the key is
 * never written in the repo, the board or the chat.
 *
 * Run:
 *   cd server && npm install && node server.js
 */

'use strict';

require('dotenv').config();

var express = require('express');
var cors = require('cors');
var path = require('path');
var GoogleGenerativeAI = null;
try {
  GoogleGenerativeAI = require('@google/generative-ai').GoogleGenerativeAI;
} catch (e) {
  // @google/generative-ai not installed (npm install not run yet):
  // the server still starts and serves the rule-based endpoints;
  // /api/chat answers with the rules reply until the dependency
  // is installed and a key is configured.
  console.warn('[Soporte V1] @google/generative-ai not installed — run npm install in server/');
}

// ── Load shared modules from public/js ─────────────────────────

var catalog = require('../public/js/catalog.js');
var catalogBellaPiel = require('../public/js/catalog-bella-piel.js');
var soporte = require('../public/js/soporte.js');
var demoDataLib = require('../public/js/demo-data.js');

// ── System prompt (catalogue as ground truth) ──────────────────

function servicesList(cat) {
  return cat.listServices().map(function (s) {
    return '- ' + s.id + ' | ' + s.name.en + ' | ' + s.name.es +
      ' | from US$' + s.priceUSD + ' (demo price)';
  }).join('\n');
}

function buildSystemPrompt(cat, catBella) {
  var b = cat.BUSINESS;
  var b2 = catBella.BUSINESS;
  return 'You are the AI support assistant of ' + b.name +
    ' and ' + b2.name +
    ', two fictional Miami businesses (demo businesses).\n\n' +
    'Business 1 details:\n' +
    '- Name: ' + b.name + '\n' +
    '- Address: ' + b.address + '\n' +
    '- Phone: ' + b.phone + '\n' +
    '- Hours: ' + cat.HOURS.label.en + '\n' +
    '- Support SLA hours (critical/high/medium/low): ' +
    cat.SUPPORT.slaHours.critical + '/' + cat.SUPPORT.slaHours.high +
    '/' + cat.SUPPORT.slaHours.medium + '/' + cat.SUPPORT.slaHours.low + '\n\n' +
    'Business 1 services (id | name EN | name ES | demo price):\n' +
    servicesList(cat) + '\n\n' +
    'Business 2 details:\n' +
    '- Name: ' + b2.name + '\n' +
    '- Address: ' + b2.address + '\n' +
    '- Phone: ' + b2.phone + '\n' +
    '- Hours: ' + catBella.HOURS.label.en + '\n' +
    '- Support SLA hours (critical/high/medium/low): ' +
    catBella.SUPPORT.slaHours.critical + '/' + catBella.SUPPORT.slaHours.high +
    '/' + catBella.SUPPORT.slaHours.medium + '/' + catBella.SUPPORT.slaHours.low + '\n\n' +
    'Business 2 services (id | name EN | name ES | demo price):\n' +
    servicesList(catBella) + '\n\n' +
    'Behaviour rules:\n' +
    '1. Always be warm, professional, and brief (under 120 words).\n' +
    '2. Answer ONLY from the catalogue above and the ticket given in the request. Never invent prices, hours, availability, testimonials or real-business data. If unsure, say so honestly.\n' +
    '3. You help clients who already bought and were delivered. Acknowledge their problem, ask for the missing detail if any, and guide them to the next step (diagnosis, fix, or escalation to a human). Never repeat a ticket fact differently from the one in the request — the facts come from the support engine, not from you.\n' +
    '4. If the problem is urgent or a health/safety concern, say a human agent will take over and do not improvise a fix.\n' +
    '5. Never ask for payment data. This is a demo: no real payments, no real WhatsApp.\n' +
    '6. Say you are the AI assistant when asked; never claim to be human.';
}

// ── Gemini setup ───────────────────────────────────────────────

var GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-flash-lite-latest';
var GEMINI_KEY = process.env.GEMINI_API_KEY;
var geminiModel = null;

if (GEMINI_KEY && GoogleGenerativeAI) {
  try {
    var genAI = new GoogleGenerativeAI(GEMINI_KEY);
    geminiModel = genAI.getGenerativeModel({
      model: GEMINI_MODEL,
      systemInstruction: buildSystemPrompt(catalog, catalogBellaPiel),
    });
    console.log('[Soporte V1] Gemini model loaded: ' + GEMINI_MODEL);
  } catch (err) {
    console.error('[Soporte V1] Failed to init Gemini:', err.message);
  }
} else if (!GEMINI_KEY) {
  console.warn('[Soporte V1] GEMINI_API_KEY not set — /api/chat will answer with the rules reply');
}

// ── In-memory store (seeded demo data) ─────────────────────────

var _data = demoDataLib.seedDemoData(new Date());

function findTicket(id) {
  for (var i = 0; i < _data.tickets.length; i++) {
    if (_data.tickets[i].id === id) return _data.tickets[i];
  }
  return null;
}

function findClient(id) {
  for (var i = 0; i < _data.clients.length; i++) {
    if (_data.clients[i].id === id) return _data.clients[i];
    if (_data.clients[i].name === id) return _data.clients[i];
  }
  return null;
}

function pendingRechecks() {
  return _data.rechecks.filter(function (r) { return r.status === 'scheduled'; });
}

// Next ids after the seeded ones (T-1001.., R-2001.., F-3001..).
// Only used if the engine does not assign an id itself.
function nextId(prefix, list, start) {
  var max = start;
  list.forEach(function (item) {
    var m = new RegExp('^' + prefix + '-(\\d+)$').exec(item.id || '');
    if (m && +m[1] > max) max = +m[1];
  });
  return prefix + '-' + (max + 1);
}

// ── Rule-based chat reply (exported for tests) ─────────────────
// With a ticket: the engine composes the reply from the ticket
// context. Without a ticket: a generic reply from the message
// classification and the catalogue — it never invents ticket,
// price or availability data, it only points to the next step.

function composeGenericReply(message, lang, classified) {
  var b = catalog.BUSINESS;
  var intent = (classified && classified.intent) || 'other';
  var es = lang === 'es';
  var text;
  if (intent === 'greeting') {
    text = es
      ? 'Hola, soy el asistente de soporte de ' + b.name + '. ¿En qué puedo ayudarte con tu servicio entregado?'
      : 'Hello, I am the support assistant of ' + b.name + '. How can I help you with your delivered service?';
  } else if (intent === 'thanks') {
    text = es
      ? 'De nada, ¡gracias a ti! Si surge cualquier otro problema con tu servicio, escríbenos por aquí.'
      : 'You are welcome, thank you! If any other issue comes up with your service, write to us here.';
  } else if (intent === 'escalate') {
    text = es
      ? 'Entendido, paso tu caso a un agente humano. Te contactaremos por este mismo canal. Si ya tienes un número de ticket, compártelo para localizar tu caso.'
      : 'Understood, I am passing your case to a human agent. We will contact you on this same channel. If you already have a ticket number, share it so we can find your case.';
  } else if (intent === 'followup') {
    text = es
      ? 'Claro, para revisar el estado de tu caso necesito tu número de ticket. ¿Me lo compartes?'
      : 'Of course, to check the status of your case I need your ticket number. Could you share it?';
  } else {
    text = es
      ? 'Gracias por escribir al soporte de ' + b.name + '. Cuéntame qué problema tienes con tu servicio entregado y, si lo tienes, tu número de ticket, para ayudarte paso a paso.'
      : 'Thank you for writing to the support of ' + b.name + '. Tell me what problem you have with your delivered service and, if you have it, your ticket number, so I can help you step by step.';
  }
  return { text: text, via: 'rules', intent: intent };
}

function replyWithRules(ticket, message, lang) {
  if (ticket) {
    return soporte.composeReply(ticket, message, lang);
  }
  var classified = soporte.classifyMessage(message);
  return composeGenericReply(message, lang, classified);
}

// ── Express ────────────────────────────────────────────────────

var app = express();
var PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// Serve the public folder so the same Node process can serve the full site.
app.use(express.static(path.join(__dirname, '..', 'public')));

// ── GET /api/health ────────────────────────────────────────────

app.get('/api/health', function (_req, res) {
  res.json({
    status: 'ok',
    gemini: !!geminiModel,
    model: geminiModel ? GEMINI_MODEL : null,
  });
});

// ── GET /api/catalog ───────────────────────────────────────────

app.get('/api/catalog', function (_req, res) {
  res.json({
    business: catalog.BUSINESS,
    hours: catalog.HOURS,
    services: catalog.listServices(),
    support: catalog.SUPPORT,
  });
});

// ── GET /api/catalogs ──────────────────────────────────────────

app.get('/api/catalogs', function (_req, res) {
  res.json({
    businesses: [
      {
        business: catalog.BUSINESS,
        hours: catalog.HOURS,
        services: catalog.listServices(),
        support: catalog.SUPPORT,
      },
      {
        business: catalogBellaPiel.BUSINESS,
        hours: catalogBellaPiel.HOURS,
        services: catalogBellaPiel.listServices(),
        support: catalogBellaPiel.SUPPORT,
      },
    ],
  });
});

// ── POST /api/chat ─────────────────────────────────────────────
// Body: { message, lang?: 'es'|'en', ticketId?, rules?: true }
// rules=true → rule-based reply (200, no Gemini needed).
// Otherwise Gemini refines the rule reply when configured; if
// the Gemini call fails, the rule-based reply is returned
// (the demo never breaks).

app.post('/api/chat', async function (req, res) {
  var body = req.body || {};
  var message = body.message;
  if (!message || typeof message !== 'string' || !message.trim()) {
    return res.status(400).json({ error: 'message is required' });
  }
  var lang = body.lang === 'es' ? 'es' : 'en';
  var classified = soporte.classifyMessage(message);
  var ticket = null;
  if (body.ticketId) {
    ticket = findTicket(body.ticketId);
    if (!ticket) {
      return res.status(404).json({ error: 'ticket not found: ' + body.ticketId });
    }
  }
  var reply = replyWithRules(ticket, message, lang);
  var text = reply.text;
  var via = 'rules';
  if (body.rules !== true && geminiModel) {
    var context = 'Client message (' + lang + '): ' + message + '\n' +
      'Message intent: ' + classified.intent + '\n' +
      (ticket
        ? 'Ticket (ground truth, do not change the facts): ' + JSON.stringify(ticket) + '\n'
        : 'No ticket yet: the client has not opened a case in this chat.\n') +
      'Rule-engine reply (same facts, your wording may differ): ' + text + '\n' +
      'Rewrite the reply in ' + (lang === 'es' ? 'Spanish' : 'English') +
      ', keeping every fact exactly.';
    try {
      var result = await geminiModel.generateContent(context);
      text = result.response.text().trim() || text;
      via = 'gemini';
    } catch (err) {
      console.error('[Soporte V1] /api/chat Gemini error, falling back to rules:', err.message);
    }
  }
  var out = { text: text, via: via, intent: classified.intent };
  if (ticket) out.ticketId = ticket.id;
  return res.json(out);
});

// ── POST /api/ticket ───────────────────────────────────────────
// Body: { clientId, clientName, businessId, channel, subject,
//         description } — creates a ticket (201).

app.post('/api/ticket', function (req, res) {
  var body = req.body || {};
  var created = soporte.createTicket({
    clientId: body.clientId,
    clientName: body.clientName,
    businessId: body.businessId,
    channel: body.channel,
    subject: body.subject,
    description: body.description,
  }, new Date());
  if (!created.ok) {
    return res.status(400).json({ error: created.error });
  }
  var ticket = created.ticket;
  if (!ticket.id) {
    ticket.id = nextId('T', _data.tickets, 1000);
  } else if (findTicket(ticket.id)) {
    ticket.id = nextId('T', _data.tickets, 1000);
  }
  _data.tickets.push(ticket);
  return res.status(201).json({ ticket: ticket });
});

// ── GET /api/tickets ───────────────────────────────────────────

app.get('/api/tickets', function (_req, res) {
  return res.json({ tickets: _data.tickets });
});

// ── GET /api/tickets/:id ───────────────────────────────────────

app.get('/api/tickets/:id', function (req, res) {
  var ticket = findTicket(req.params.id);
  if (!ticket) {
    return res.status(404).json({ error: 'ticket not found: ' + req.params.id });
  }
  return res.json({ ticket: ticket });
});

// ── POST /api/triage ───────────────────────────────────────────
// Body: { ticket: {...} } — classify the ticket (type, severity,
// urgency, priority, SLA due). The stored ticket is updated when
// the id matches a seeded/created ticket.

app.post('/api/triage', function (req, res) {
  var ticket = (req.body || {}).ticket;
  if (!ticket || typeof ticket !== 'object') {
    return res.status(400).json({ error: 'ticket is required' });
  }
  var triage = soporte.triageTicket(ticket);
  ticket.type = triage.type;
  ticket.severity = triage.severity;
  ticket.urgency = triage.urgency;
  ticket.priority = triage.priority;
  ticket.slaDue = triage.slaDue;
  ticket.status = 'triaging';
  var stored = ticket.id ? findTicket(ticket.id) : null;
  if (stored) {
    stored.type = triage.type;
    stored.severity = triage.severity;
    stored.urgency = triage.urgency;
    stored.priority = triage.priority;
    stored.slaDue = triage.slaDue;
    stored.status = 'triaging';
  }
  return res.json({ ticket: ticket, triage: triage });
});

// ── POST /api/diagnose ─────────────────────────────────────────
// Body: { ticketId, answers: { whatHappened, whenItStarted,
//         stepsTried, deviceOrContext } }.

app.post('/api/diagnose', function (req, res) {
  var body = req.body || {};
  if (!body.ticketId || typeof body.ticketId !== 'string') {
    return res.status(400).json({ error: 'ticketId is required' });
  }
  var ticket = findTicket(body.ticketId);
  if (!ticket) {
    return res.status(404).json({ error: 'ticket not found: ' + body.ticketId });
  }
  var diagnosed = soporte.diagnoseTicket(ticket, body.answers || {});
  // diagnoseTicket returns { diagnosis: {...} } (brief §4); the
  // endpoint answers { diagnosis } (brief §6) — unwrap one level.
  var diagnosis = diagnosed.diagnosis || diagnosed;
  ticket.status = 'diagnosing';
  return res.json({ diagnosis: diagnosis });
});

// ── POST /api/resolve ──────────────────────────────────────────
// Body: { ticketId, resolution: { steps[], escalated, text } }.

app.post('/api/resolve', function (req, res) {
  var body = req.body || {};
  if (!body.ticketId || typeof body.ticketId !== 'string') {
    return res.status(400).json({ error: 'ticketId is required' });
  }
  if (!body.resolution || typeof body.resolution !== 'object') {
    return res.status(400).json({ error: 'resolution is required' });
  }
  var ticket = findTicket(body.ticketId);
  if (!ticket) {
    return res.status(404).json({ error: 'ticket not found: ' + body.ticketId });
  }
  var resolved = soporte.resolveTicket(ticket, body.resolution);
  // resolveTicket returns { ticket, resolution } (brief §4).
  var resolvedTicket = resolved.ticket || ticket;
  var resolution = resolved.resolution || resolved;
  var idx = _data.tickets.indexOf(ticket);
  if (idx !== -1) _data.tickets[idx] = resolvedTicket;
  return res.json({ ticket: resolvedTicket, resolution: resolution });
});

// ── POST /api/followup ─────────────────────────────────────────
// Body: { ticketId, satisfaction?: 1..5 }.

app.post('/api/followup', function (req, res) {
  var body = req.body || {};
  if (!body.ticketId || typeof body.ticketId !== 'string') {
    return res.status(400).json({ error: 'ticketId is required' });
  }
  if (typeof body.satisfaction !== 'undefined') {
    if (typeof body.satisfaction !== 'number' ||
        body.satisfaction < 1 || body.satisfaction > 5) {
      return res.status(400).json({ error: 'satisfaction must be a number 1..5' });
    }
  }
  var ticket = findTicket(body.ticketId);
  if (!ticket) {
    return res.status(404).json({ error: 'ticket not found: ' + body.ticketId });
  }
  var followupResult = soporte.followUpTicket(ticket, body.satisfaction);
  // followUpTicket returns { followup: {...} } (brief §4).
  var followup = followupResult.followup || followupResult;
  ticket.satisfaction = followup.satisfaction;
  if (followup.confirmed) ticket.status = 'closed';
  return res.json({ followup: followup });
});

// ── POST /api/recheck ──────────────────────────────────────────
// Body: { clientId, deliveredAt? } — schedules the day-30
// recheck (deliveredAt + 30 days), 201. deliveredAt defaults
// to the client's own delivery date from the seed data.

app.post('/api/recheck', function (req, res) {
  var body = req.body || {};
  if (!body.clientId || typeof body.clientId !== 'string') {
    return res.status(400).json({ error: 'clientId is required' });
  }
  var client = findClient(body.clientId);
  if (!client) {
    return res.status(404).json({ error: 'client not found: ' + body.clientId });
  }
  var deliveredAt = body.deliveredAt || client.deliveredAt;
  if (!deliveredAt) {
    return res.status(400).json({ error: 'deliveredAt is required (client has no delivery date)' });
  }
  var created = soporte.scheduleRecheck(client, deliveredAt, new Date());
  // scheduleRecheck returns { recheck: {...} } (brief §4).
  var recheck = created.recheck || created;
  if (!recheck.id) {
    recheck.id = nextId('R', _data.rechecks, 2000);
  } else if (_data.rechecks.some(function (r) { return r.id === recheck.id; })) {
    recheck.id = nextId('R', _data.rechecks, 2000);
  }
  _data.rechecks.push(recheck);
  return res.status(201).json({ recheck: recheck });
});

// ── GET /api/rechecks ──────────────────────────────────────────

app.get('/api/rechecks', function (_req, res) {
  return res.json({ rechecks: pendingRechecks() });
});

// ── POST /api/feedback ─────────────────────────────────────────
// Body: { ticketId, category, note } — feedback entry sent to
// Cerebro Digital, 201. category: what-failed | what-to-improve
// | process-gap | other.

app.post('/api/feedback', function (req, res) {
  var body = req.body || {};
  if (!body.ticketId || typeof body.ticketId !== 'string') {
    return res.status(400).json({ error: 'ticketId is required' });
  }
  if (!body.category || typeof body.category !== 'string') {
    return res.status(400).json({ error: 'category is required' });
  }
  var ticket = findTicket(body.ticketId);
  if (!ticket) {
    return res.status(404).json({ error: 'ticket not found: ' + body.ticketId });
  }
  var recorded = soporte.recordFeedback(ticket, body.category, body.note || '');
  // recordFeedback returns { feedback: {...} } (brief §4).
  var feedback = recorded.feedback || recorded;
  if (!feedback.id) {
    feedback.id = nextId('F', _data.feedbacks, 3000);
  } else if (_data.feedbacks.some(function (f) { return f.id === feedback.id; })) {
    feedback.id = nextId('F', _data.feedbacks, 3000);
  }
  _data.feedbacks.push(feedback);
  return res.status(201).json({ feedback: feedback });
});

// ── GET /api/feedback ──────────────────────────────────────────

app.get('/api/feedback', function (_req, res) {
  return res.json({ feedbacks: _data.feedbacks });
});

// ── GET /api/templates ─────────────────────────────────────────

app.get('/api/templates', function (_req, res) {
  return res.json({ templates: soporte.TEMPLATES });
});

// ── GET /api/metricas ──────────────────────────────────────────

app.get('/api/metricas', function (_req, res) {
  return res.json(soporte.computeSupportMetrics(_data.tickets, _data.rechecks, _data.feedbacks));
});

// ── Start ──────────────────────────────────────────────────────

if (require.main === module) {
  app.listen(PORT, function () {
    console.log('[Soporte V1] Server listening on http://localhost:' + PORT);
    if (!geminiModel) {
      console.warn('[Soporte V1] WARNING: Gemini not configured. Add GEMINI_API_KEY to server/.env');
    }
  });
}

module.exports = app;
module.exports.buildSystemPrompt = buildSystemPrompt;
module.exports.replyWithRules = replyWithRules;
module.exports.composeGenericReply = composeGenericReply;
module.exports.findTicket = findTicket;
module.exports.findClient = findClient;
module.exports.pendingRechecks = pendingRechecks;
module.exports.getStore = function () { return _data; };
module.exports.GEMINI_MODEL = GEMINI_MODEL;
