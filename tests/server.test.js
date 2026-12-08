/**
 * tests/server.test.js — HTTP endpoints of the Soporte V1 backend.
 *
 * The live Gemini call itself is NOT tested here: it needs the free
 * key, which the Supervisor recovers in AI Studio at deploy time.
 * The server is started on an ephemeral port with plain node http —
 * no test framework, no extra deps beyond the server's own.
 *
 * Run: node --test tests/server.test.js
 */

'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var http = require('http');
var server = require('../server/server.js');
var catalog = require('../public/js/catalog.js');
var catalogBellaPiel = require('../public/js/catalog-bella-piel.js');
var soporte = require('../public/js/soporte.js');

var PORT = 0;
var srv = null;

test.before(function () {
  return new Promise(function (resolve, reject) {
    srv = server.listen(0, '127.0.0.1', function () {
      PORT = srv.address().port;
      resolve();
    });
    srv.on('error', reject);
  });
});

test.after(function () {
  return new Promise(function (resolve) { srv.close(resolve); });
});

function request(method, path, body) {
  return new Promise(function (resolve, reject) {
    var payload = body ? JSON.stringify(body) : null;
    var req = http.request({
      host: '127.0.0.1', port: PORT, path: path, method: method,
      headers: payload
        ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) }
        : {},
    }, function (res) {
      var chunks = '';
      res.on('data', function (c) { chunks += c; });
      res.on('end', function () {
        var parsed = null;
        try { parsed = JSON.parse(chunks); } catch (e) { parsed = null; }
        resolve({ status: res.statusCode, body: parsed, raw: chunks });
      });
    });
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

function newTicketPayload(subject, description) {
  return {
    clientId: 'C-1', clientName: 'María González', businessId: 'academia',
    channel: 'chat', subject: subject, description: description || '',
  };
}

async function createTicketViaApi(subject, description) {
  var r = await request('POST', '/api/ticket', newTicketPayload(subject, description));
  assert.strictEqual(r.status, 201, 'ticket creation should return 201: ' + JSON.stringify(r.body));
  return r.body.ticket;
}

// ── System prompt (ground truth) ─────────────────────────────────

test('buildSystemPrompt contains both catalogues, prices and the never-invent rule', function () {
  var prompt = server.buildSystemPrompt(catalog, catalogBellaPiel);
  assert.ok(prompt.indexOf('Academia Focus English') !== -1);
  assert.ok(prompt.indexOf('Clínica Estética Bella Piel') !== -1);
  catalog.listServices().forEach(function (s) {
    assert.ok(prompt.indexOf(s.id) !== -1, 'prompt missing service ' + s.id);
    assert.ok(prompt.indexOf('US$' + s.priceUSD) !== -1, 'prompt missing price of ' + s.id);
  });
  catalogBellaPiel.listServices().forEach(function (s) {
    assert.ok(prompt.indexOf(s.id) !== -1, 'prompt missing service ' + s.id);
  });
  assert.ok(prompt.indexOf('Never invent prices') !== -1);
  assert.ok(prompt.indexOf('never claim to be human') !== -1);
});

// ── Rule engine on the server ────────────────────────────────────

test('replyWithRules with a ticket composes a rules reply naming the ticket', function () {
  var t = soporte.createTicket(newTicketPayload('No puedo entrar a la plataforma'), '2026-12-07T12:00:00Z').ticket;
  var reply = server.replyWithRules(t, 'No puedo entrar a la plataforma', 'es');
  assert.strictEqual(reply.via, 'rules');
  assert.ok(reply.text.indexOf(t.id) !== -1);
});

test('replyWithRules without a ticket answers generically (greeting)', function () {
  var reply = server.replyWithRules(null, 'Hola', 'es');
  assert.strictEqual(reply.via, 'rules');
  assert.strictEqual(reply.intent, 'greeting');
  assert.ok(reply.text.indexOf('Academia Focus English') !== -1);
});

// ── Health / catalogs ────────────────────────────────────────────

test('GET /api/health reports ok and gemini=false without a key', async function () {
  var r = await request('GET', '/api/health');
  assert.strictEqual(r.status, 200);
  assert.strictEqual(r.body.status, 'ok');
  assert.strictEqual(r.body.gemini, false);
});

test('GET /api/catalog returns Academia Focus English with 3 services and SLA', async function () {
  var r = await request('GET', '/api/catalog');
  assert.strictEqual(r.status, 200);
  assert.strictEqual(r.body.business.name, 'Academia Focus English');
  assert.strictEqual(r.body.services.length, 3);
  assert.deepStrictEqual(r.body.support.slaHours, { critical: 4, high: 8, medium: 24, low: 72 });
  assert.deepStrictEqual(r.body.support.channels, ['chat', 'whatsapp-demo', 'email-demo']);
});

test('GET /api/catalogs returns both businesses', async function () {
  var r = await request('GET', '/api/catalogs');
  assert.strictEqual(r.status, 200);
  assert.strictEqual(r.body.businesses.length, 2);
  assert.strictEqual(r.body.businesses[0].business.name, 'Academia Focus English');
  assert.strictEqual(r.body.businesses[1].business.name, 'Clínica Estética Bella Piel');
  assert.strictEqual(r.body.businesses[1].services.length, 3);
});

// ── Tickets ──────────────────────────────────────────────────────

test('GET /api/tickets returns the 6 seeded tickets', async function () {
  var r = await request('GET', '/api/tickets');
  assert.strictEqual(r.status, 200);
  assert.ok(r.body.tickets.length >= 6, 'expected at least the 6 seeded tickets');
  var ids = r.body.tickets.map(function (t) { return t.id; });
  ['T-1001', 'T-1002', 'T-1003', 'T-1004', 'T-1005', 'T-1006'].forEach(function (id) {
    assert.ok(ids.indexOf(id) !== -1, 'missing seeded ticket ' + id);
  });
});

test('GET /api/tickets/T-1001 returns the technical/high platform ticket', async function () {
  var r = await request('GET', '/api/tickets/T-1001');
  assert.strictEqual(r.status, 200);
  assert.strictEqual(r.body.ticket.id, 'T-1001');
  assert.strictEqual(r.body.ticket.type, 'technical');
  assert.strictEqual(r.body.ticket.severity, 'high');
  assert.strictEqual(r.body.ticket.priority, 'P2');
});

test('GET /api/tickets/T-9999 returns 404', async function () {
  var r = await request('GET', '/api/tickets/T-9999');
  assert.strictEqual(r.status, 404);
  assert.ok(r.body.error);
});

test('POST /api/ticket creates a ticket (201) with type/severity/priority/SLA', async function () {
  var r = await request('POST', '/api/ticket', newTicketPayload('Me cobraron dos veces la sesión'));
  assert.strictEqual(r.status, 201);
  assert.ok(r.body.ticket.id.indexOf('T-') === 0);
  assert.strictEqual(r.body.ticket.type, 'billing');
  assert.strictEqual(r.body.ticket.severity, 'high');
  assert.strictEqual(r.body.ticket.priority, 'P2');
  assert.ok(r.body.ticket.slaDue);
  var fetched = await request('GET', '/api/tickets/' + r.body.ticket.id);
  assert.strictEqual(fetched.status, 200);
  assert.strictEqual(fetched.body.ticket.subject, 'Me cobraron dos veces la sesión');
});

test('POST /api/ticket answers 400 without a subject', async function () {
  var r = await request('POST', '/api/ticket', { clientId: 'C-1', clientName: 'X', businessId: 'academia' });
  assert.strictEqual(r.status, 400);
  assert.ok(r.body.error);
});

// ── Chat ─────────────────────────────────────────────────────────

test('POST /api/chat with rules=true and a ticketId returns the rules reply (200)', async function () {
  var r = await request('POST', '/api/chat', {
    message: 'No puedo entrar a la plataforma', lang: 'es', ticketId: 'T-1001', rules: true,
  });
  assert.strictEqual(r.status, 200);
  assert.strictEqual(r.body.via, 'rules');
  assert.strictEqual(r.body.ticketId, 'T-1001');
  assert.strictEqual(r.body.intent, 'problem');
  assert.ok(r.body.text.indexOf('T-1001') !== -1);
});

test('POST /api/chat without a ticketId returns a generic rules reply (200)', async function () {
  var r = await request('POST', '/api/chat', { message: 'Hola', lang: 'es', rules: true });
  assert.strictEqual(r.status, 200);
  assert.strictEqual(r.body.via, 'rules');
  assert.strictEqual(r.body.intent, 'greeting');
  assert.ok(r.body.text.length > 0);
});

test('POST /api/chat without rules also answers 200 via rules when Gemini is not configured', async function () {
  var r = await request('POST', '/api/chat', { message: 'Hola', lang: 'es' });
  assert.strictEqual(r.status, 200);
  assert.strictEqual(r.body.via, 'rules');
});

test('POST /api/chat answers 400 for an empty message', async function () {
  var r = await request('POST', '/api/chat', { message: '   ', rules: true });
  assert.strictEqual(r.status, 400);
  var r2 = await request('POST', '/api/chat', { rules: true });
  assert.strictEqual(r2.status, 400);
});

test('POST /api/chat answers 404 for an unknown ticketId', async function () {
  var r = await request('POST', '/api/chat', { message: 'Hola', ticketId: 'T-9999', rules: true });
  assert.strictEqual(r.status, 404);
});

// ── Flow endpoints ───────────────────────────────────────────────

test('POST /api/triage classifies a ticket and returns reasons', async function () {
  var r = await request('POST', '/api/triage', {
    ticket: { id: 'T-temp', subject: 'Reacción en la piel tras la sesión', description: 'Dolor.',
              createdAt: '2026-12-07T12:00:00Z', status: 'open' },
  });
  assert.strictEqual(r.status, 200);
  assert.strictEqual(r.body.triage.type, 'technical');
  assert.strictEqual(r.body.triage.severity, 'critical');
  assert.strictEqual(r.body.triage.priority, 'P1');
  assert.ok(Array.isArray(r.body.triage.reasons) && r.body.triage.reasons.length > 0);
  assert.strictEqual(r.body.ticket.status, 'triaging');
});

test('POST /api/triage answers 400 without a ticket', async function () {
  var r = await request('POST', '/api/triage', {});
  assert.strictEqual(r.status, 400);
});

test('POST /api/diagnose returns the diagnosis with evidence and gaps', async function () {
  var t = await createTicketViaApi('No puedo entrar a la plataforma');
  var r = await request('POST', '/api/diagnose', {
    ticketId: t.id,
    answers: { whatHappened: 'Error al entrar', whenItStarted: 'Ayer', stepsTried: '', deviceOrContext: 'Portátil' },
  });
  assert.strictEqual(r.status, 200);
  assert.strictEqual(r.body.diagnosis.evidence.length, 3);
  assert.deepStrictEqual(r.body.diagnosis.gaps, ['stepsTried']);
  assert.strictEqual(r.body.diagnosis.reproduced, false);
});

test('POST /api/diagnose answers 404 for an unknown ticketId', async function () {
  var r = await request('POST', '/api/diagnose', { ticketId: 'T-9999', answers: {} });
  assert.strictEqual(r.status, 404);
});

test('POST /api/resolve resolves the ticket (guided steps or escalation)', async function () {
  var t = await createTicketViaApi('El audio de la lección 4 no se escucha');
  var r = await request('POST', '/api/resolve', {
    ticketId: t.id,
    resolution: { steps: ['Checked the file', 'Re-uploaded the audio'], escalated: false,
                  text: 'audio re-uploaded, it plays correctly now' },
  });
  assert.strictEqual(r.status, 200);
  assert.strictEqual(r.body.ticket.status, 'resolved');
  assert.strictEqual(r.body.resolution.escalated, false);
  assert.strictEqual(r.body.resolution.steps.length, 2);
});

test('POST /api/resolve answers 400 without a resolution', async function () {
  var t = await createTicketViaApi('No puedo entrar a la plataforma');
  var r = await request('POST', '/api/resolve', { ticketId: t.id });
  assert.strictEqual(r.status, 400);
});

test('POST /api/followup records satisfaction and confirms at 4+', async function () {
  var t = await createTicketViaApi('El audio de la lección 4 no se escucha');
  await request('POST', '/api/resolve', { ticketId: t.id, resolution: { text: 'fixed' } });
  var r = await request('POST', '/api/followup', { ticketId: t.id, satisfaction: 5 });
  assert.strictEqual(r.status, 200);
  assert.strictEqual(r.body.followup.satisfaction, 5);
  assert.strictEqual(r.body.followup.confirmed, true);
  var r2 = await request('POST', '/api/followup', { ticketId: t.id, satisfaction: 2 });
  assert.strictEqual(r2.body.followup.confirmed, false);
});

test('POST /api/followup answers 400 for a satisfaction outside 1..5', async function () {
  var t = await createTicketViaApi('No puedo entrar a la plataforma');
  var r = await request('POST', '/api/followup', { ticketId: t.id, satisfaction: 9 });
  assert.strictEqual(r.status, 400);
});

// ── Rechecks / feedback / templates / metricas ───────────────────

test('POST /api/recheck schedules the day-30 recheck (201, delivered + 30 days)', async function () {
  var r = await request('POST', '/api/recheck', { clientId: 'C-1' });
  assert.strictEqual(r.status, 201);
  assert.strictEqual(r.body.recheck.clientId, 'C-1');
  assert.strictEqual(r.body.recheck.scheduledFor, '2026-12-15T14:00:00.000Z');
  assert.strictEqual(r.body.recheck.status, 'scheduled');
});

test('POST /api/recheck answers 404 for an unknown clientId', async function () {
  var r = await request('POST', '/api/recheck', { clientId: 'C-99' });
  assert.strictEqual(r.status, 404);
});

test('GET /api/rechecks returns the pending (scheduled) rechecks', async function () {
  var r = await request('GET', '/api/rechecks');
  assert.strictEqual(r.status, 200);
  assert.ok(r.body.rechecks.length >= 2);
  r.body.rechecks.forEach(function (rec) { assert.strictEqual(rec.status, 'scheduled'); });
});

test('POST /api/feedback records feedback to Cerebro Digital (201)', async function () {
  var r = await request('POST', '/api/feedback', {
    ticketId: 'T-1001', category: 'what-to-improve', note: 'login errors need a clearer message',
  });
  assert.strictEqual(r.status, 201);
  assert.strictEqual(r.body.feedback.sentToCerebro, true);
  assert.strictEqual(r.body.feedback.ticketId, 'T-1001');
  assert.strictEqual(r.body.feedback.category, 'what-to-improve');
});

test('POST /api/feedback answers 404 for an unknown ticketId', async function () {
  var r = await request('POST', '/api/feedback', {
    ticketId: 'T-9999', category: 'other', note: 'x',
  });
  assert.strictEqual(r.status, 404);
});

test('GET /api/feedback returns the seeded feedback entries', async function () {
  var r = await request('GET', '/api/feedback');
  assert.strictEqual(r.status, 200);
  assert.ok(r.body.feedbacks.length >= 2);
  assert.strictEqual(r.body.feedbacks[0].id, 'F-3001');
});

test('GET /api/templates returns the 5 templates in EN and ES', async function () {
  var r = await request('GET', '/api/templates');
  assert.strictEqual(r.status, 200);
  assert.deepStrictEqual(Object.keys(r.body.templates).sort(),
    ['acknowledgement', 'diagnosis-request', 'follow-up', 'recheck', 'resolution']);
  Object.keys(r.body.templates).forEach(function (id) {
    assert.ok(r.body.templates[id].en);
    assert.ok(r.body.templates[id].es);
  });
});

test('GET /api/metricas returns metrics including the seed (open ≥ 4, resolved ≥ 2)', async function () {
  // Lower bounds, not exact counts: earlier tests in this file create
  // extra tickets, so the counts grow; the exact seed metrics are
  // asserted in demo-data.test.js.
  var r = await request('GET', '/api/metricas');
  assert.strictEqual(r.status, 200);
  assert.ok(r.body.open >= 4);
  assert.ok(r.body.resolved >= 2);
  assert.ok(r.body.feedbackCount >= 2);
  assert.ok(r.body.rechecksPending >= 2);
  assert.ok(typeof r.body.satisfactionAvg === 'number');
  assert.ok(r.body.satisfactionAvg >= 1 && r.body.satisfactionAvg <= 5);
  assert.ok(typeof r.body.slaBreached === 'number' && r.body.slaBreached >= 2);
  assert.ok(r.body.byStatus && r.body.byType && r.body.bySeverity);
});

// ── Full ticket flow end-to-end ──────────────────────────────────

test('full ticket flow end-to-end: create → triage → diagnose → resolve → followup', async function () {
  var created = await createTicketViaApi('No puedo entrar a la plataforma', 'Me da error al poner mi correo.');
  assert.strictEqual(created.type, 'technical');
  assert.strictEqual(created.status, 'open');

  var triage = await request('POST', '/api/triage', { ticket: created });
  assert.strictEqual(triage.status, 200);
  assert.strictEqual(triage.body.triage.severity, 'high');

  var diag = await request('POST', '/api/diagnose', {
    ticketId: created.id,
    answers: { whatHappened: 'Error al entrar', whenItStarted: 'Ayer',
               stepsTried: 'Probé con otro navegador', deviceOrContext: 'Portátil' },
  });
  assert.strictEqual(diag.status, 200);
  assert.strictEqual(diag.body.diagnosis.reproduced, true);

  var resolved = await request('POST', '/api/resolve', {
    ticketId: created.id,
    resolution: { steps: ['Reset the password'], escalated: false, text: 'password reset and login confirmed' },
  });
  assert.strictEqual(resolved.status, 200);
  assert.strictEqual(resolved.body.ticket.status, 'resolved');

  var follow = await request('POST', '/api/followup', { ticketId: created.id, satisfaction: 4 });
  assert.strictEqual(follow.status, 200);
  assert.strictEqual(follow.body.followup.confirmed, true);

  var fetched = await request('GET', '/api/tickets/' + created.id);
  assert.strictEqual(fetched.body.ticket.satisfaction, 4);
  assert.strictEqual(fetched.body.ticket.status, 'closed');
});

// ── Static frontend ──────────────────────────────────────────────

test('the frontend index is served statically at /', async function () {
  var r = await request('GET', '/');
  assert.strictEqual(r.status, 200);
  assert.ok(r.raw.indexOf('Soporte') !== -1 || r.raw.indexOf('soporte') !== -1);
});

test('GET /js/soporte.js serves the engine (200)', async function () {
  var r = await request('GET', '/js/soporte.js');
  assert.strictEqual(r.status, 200);
  assert.ok(r.raw.indexOf('SoporteEngine') !== -1);
});
