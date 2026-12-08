/**
 * soporte.js — Inbound post-delivery support engine (DOM-19)
 *
 * The Especialista de Soporte is INBOUND: a client who already
 * bought and was delivered arrives with a problem. It is NOT
 * outbound prospection (DOM-15) and NOT the DOM-06 web assistant.
 * Flow: triage → diagnose → resolve (or escalate) → follow-up →
 * day-30 recheck → feedback to Cerebro Digital.
 *
 * Business data comes ONLY from the catalogues
 * (public/js/catalog.js — business 1;
 * public/js/catalog-bella-piel.js — business 2). This file holds
 * no business-specific data, no prices and no real contact data,
 * so swapping the catalogue file serves a second business with
 * no code changes. Every client and every number in the demo is
 * FICTIONAL and labelled demo.
 *
 * Rules (hard, from the DOM-19 build brief):
 * - Never present an inference as a fact: a diagnosis always
 *   carries observable evidence; missing information is listed
 *   as a gap, never invented.
 * - Never invent prices, dates, URLs or testimonials.
 * - No real payments, no real WhatsApp (channel simulated,
 *   labelled «demo»). No real client is ever contacted: all demo
 *   data is fictional.
 *
 * Used by: browser (script tag), Node backend (require) and tests.
 * No ES module syntax — classic script for GitHub Pages compatibility.
 */

(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory();            // Node / tests
  } else {
    root.SoporteEngine = factory();        // Browser
  }
}(typeof self !== 'undefined' ? self : this, function () {

  'use strict';

  // ── Constants ────────────────────────────────────────────────

  // SLA hours by severity (clock hours, demo) — mirrors the
  // catalogues' SUPPORT.slaHours.
  var SLA_HOURS = { critical: 4, high: 8, medium: 24, low: 72 };

  var SEVERITIES = [
    { id: 'low',      label: { en: 'Low',      es: 'Baja' } },
    { id: 'medium',   label: { en: 'Medium',   es: 'Media' } },
    { id: 'high',     label: { en: 'High',     es: 'Alta' } },
    { id: 'critical', label: { en: 'Critical', es: 'Crítica' } },
  ];

  var STATUSES = [
    { id: 'open',           label: { en: 'Open',            es: 'Abierto' } },
    { id: 'triaging',       label: { en: 'Triaging',        es: 'En triaje' } },
    { id: 'diagnosing',     label: { en: 'Diagnosing',      es: 'En diagnóstico' } },
    { id: 'resolving',      label: { en: 'Resolving',       es: 'En resolución' } },
    { id: 'waiting-client', label: { en: 'Waiting on client', es: 'Esperando al cliente' } },
    { id: 'resolved',       label: { en: 'Resolved',        es: 'Resuelto' } },
    { id: 'closed',         label: { en: 'Closed',          es: 'Cerrado' } },
  ];

  var ISSUE_TYPES = [
    { id: 'technical', label: { en: 'Technical', es: 'Técnico' } },
    { id: 'billing',   label: { en: 'Billing',   es: 'Facturación' } },
    { id: 'schedule',  label: { en: 'Schedule',  es: 'Horario' } },
    { id: 'content',   label: { en: 'Content',   es: 'Contenido' } },
    { id: 'access',    label: { en: 'Access',    es: 'Acceso' } },
    { id: 'other',     label: { en: 'Other',     es: 'Otro' } },
  ];

  var PRIORITIES = { critical: 'P1', high: 'P2', medium: 'P3', low: 'P4' };

  var FEEDBACK_CATEGORIES = ['what-failed', 'what-to-improve', 'process-gap', 'other'];

  var WHATSAPP_DEMO_LABEL = {
    en: 'Demo mode — simulated channel, no live WhatsApp API',
    es: 'Modo demo — canal simulado, sin WhatsApp real',
  };

  // ── Text helpers ─────────────────────────────────────────────

  function normalize(text) {
    return (text || '')
      .toLowerCase()
      .replace(/[áàä]/g, 'a').replace(/[éèë]/g, 'e')
      .replace(/[íìï]/g, 'i').replace(/[óòö]/g, 'o')
      .replace(/[úùü]/g, 'u').replace(/ñ/g, 'n')
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function containsPhrase(norm, phrase) {
    return (' ' + norm + ' ').indexOf(' ' + phrase + ' ') !== -1;
  }

  function addHistory(ticket, event, detail) {
    if (!ticket.history) ticket.history = [];
    ticket.history.push({ at: new Date().toISOString(), event: event, note: detail || '' });
    return ticket.history[ticket.history.length - 1];
  }

  // ── Keyword detection (EN + ES) ──────────────────────────────
  // Order matters: billing and content are checked before
  // technical, and technical before schedule, so «reacción en la
  // piel tras la sesión» classifies as technical (not schedule)
  // and «el audio de la lección no se escucha» as content
  // (not technical).

  var TYPE_RULES = [
    { type: 'billing', phrases: ['cobro', 'cobraron', 'cobrar', 'factura', 'pago', 'pagar', 'doble', 'charge', 'charged', 'billing', 'payment', 'invoice', 'refund', 'reembolso', 'tarjeta'] },
    { type: 'content', phrases: ['leccion', 'lesson', 'audio', 'video', 'material', 'ejercicio', 'no se escucha', 'no se ve'] },
    { type: 'technical', phrases: ['plataforma', 'platform', 'entrar', 'login', 'error', 'no funciona', 'no carga', 'crash', 'app', 'sistema', 'no abre', 'doesnt work', 'not working', 'reaccion', 'reaction', 'alergia', 'allergic', 'piel', 'irritacion', 'dolor', 'hinchazon', 'website'] },
    { type: 'schedule', phrases: ['horario', 'cita', 'agenda', 'sesion', 'proxima sesion', 'cuando es', 'reschedule', 'appointment', 'next session', 'when is', 'clase'] },
    { type: 'access', phrases: ['contrasena', 'password', 'olvide', 'cuenta bloqueada', 'locked out', 'acceso', 'access', 'reset'] },
  ];

  var SEVERITY_RULES = [
    { severity: 'critical', phrases: ['reaccion', 'alergia', 'emergencia', 'urgente', 'dolor', 'hinchazon', 'quemadura', 'hospital', 'emergency', 'allergic', 'reaction', 'burn', 'grave'] },
    { severity: 'high', phrases: ['no puedo entrar', 'no funciona', 'doble', 'dos veces', 'charged twice', 'double charge', 'cannot log in', 'cant log in', 'bloqueado', 'blocked', 'urgent', 'no puedo'] },
    { severity: 'medium', phrases: ['cambiar', 'change', 'horario', 'schedule', 'reprogramar'] },
    { severity: 'low', phrases: ['cuando es', 'when is', 'pregunta', 'duda', 'question', 'proxima sesion', 'next session'] },
  ];

  var DEFAULT_SEVERITY_BY_TYPE = {
    technical: 'high', billing: 'high', access: 'high',
    schedule: 'medium', content: 'low', other: 'low',
  };

  function detectType(text) {
    var norm = normalize(text);
    for (var i = 0; i < TYPE_RULES.length; i++) {
      var rule = TYPE_RULES[i];
      for (var j = 0; j < rule.phrases.length; j++) {
        if (containsPhrase(norm, rule.phrases[j])) {
          return { type: rule.type, matched: rule.phrases[j] };
        }
      }
    }
    return { type: 'other', matched: null };
  }

  function detectSeverity(text, type) {
    var norm = normalize(text);
    var matched = null;
    for (var i = 0; i < SEVERITY_RULES.length; i++) {
      var rule = SEVERITY_RULES[i];
      for (var j = 0; j < rule.phrases.length; j++) {
        if (containsPhrase(norm, rule.phrases[j])) {
          matched = { severity: rule.severity, matched: rule.phrases[j] };
          break;
        }
      }
      if (matched) break;
    }
    if (matched) return matched;
    return { severity: DEFAULT_SEVERITY_BY_TYPE[type] || 'low', matched: null };
  }

  function urgencyFor(severity, text) {
    var norm = normalize(text || '');
    if (severity === 'critical') return 'urgent';
    if (containsPhrase(norm, 'urgente') || containsPhrase(norm, 'urgent') ||
        containsPhrase(norm, 'asap') || containsPhrase(norm, 'ahora mismo')) {
      return 'urgent';
    }
    if (severity === 'high') return 'high';
    if (severity === 'medium') return 'normal';
    return 'low';
  }

  // ── SLA ──────────────────────────────────────────────────────

  function slaDueFor(severity, createdAt) {
    var hours = SLA_HOURS[severity];
    if (typeof hours !== 'number') hours = SLA_HOURS.low;
    var base = createdAt ? new Date(createdAt) : new Date();
    if (isNaN(base.getTime())) base = new Date();
    return new Date(base.getTime() + hours * 60 * 60 * 1000).toISOString();
  }

  function isSlaBreached(ticket, now) {
    if (!ticket || !ticket.slaDue) return false;
    if (ticket.status === 'resolved' || ticket.status === 'closed') return false;
    var at = now ? new Date(now) : new Date();
    return at.getTime() > new Date(ticket.slaDue).getTime();
  }

  // ── Tickets ──────────────────────────────────────────────────

  var ticketCounter = 1000;
  var recheckCounter = 2000;
  var feedbackCounter = 3000;

  // Resets the demo ID counters so a fresh seed is deterministic
  // (R-2001…, F-3001…) no matter what ran before in the process.
  // Used by demo-data.js at the start of seedDemoData.
  function resetCounters() {
    ticketCounter = 1000;
    recheckCounter = 2000;
    feedbackCounter = 3000;
  }

  function nextTicketId() {
    ticketCounter += 1;
    return 'T-' + ticketCounter;
  }

  function createTicket(data, now) {
    var d = data || {};
    var missing = [];
    ['clientId', 'clientName', 'businessId', 'subject'].forEach(function (f) {
      if (!d[f]) missing.push(f);
    });
    if (missing.length) {
      return { ok: false, error: 'missing required fields: ' + missing.join(', ') };
    }
    var at = now ? new Date(now) : new Date();
    if (isNaN(at.getTime())) at = new Date();
    var createdAt = d.createdAt || at.toISOString();
    var text = (d.subject || '') + ' ' + (d.description || '');
    var typeInfo = detectType(text);
    var sevInfo = detectSeverity(text, typeInfo.type);
    var ticket = {
      id: d.id || nextTicketId(),
      clientId: d.clientId,
      clientName: d.clientName,
      businessId: d.businessId,
      channel: d.channel || 'chat',
      subject: d.subject,
      description: d.description || '',
      type: typeInfo.type,
      severity: sevInfo.severity,
      urgency: urgencyFor(sevInfo.severity, text),
      priority: PRIORITIES[sevInfo.severity],
      status: 'open',
      createdAt: createdAt,
      slaDue: slaDueFor(sevInfo.severity, createdAt),
      history: [],
      resolution: null,
      satisfaction: null,
      escalated: false,
    };
    addHistory(ticket, 'created',
      'Ticket opened via ' + ticket.channel + ' — type ' + ticket.type +
      ', severity ' + ticket.severity + ', priority ' + ticket.priority);
    return { ok: true, ticket: ticket };
  }

  function triageTicket(ticket) {
    if (!ticket) return { ok: false, error: 'ticket is required' };
    var text = (ticket.subject || '') + ' ' + (ticket.description || '');
    var typeInfo = detectType(text);
    var sevInfo = detectSeverity(text, typeInfo.type);
    var reasons = [];
    if (typeInfo.matched) reasons.push('keyword "' + typeInfo.matched + '" → type ' + typeInfo.type);
    if (sevInfo.matched) reasons.push('keyword "' + sevInfo.matched + '" → severity ' + sevInfo.severity);
    if (!reasons.length) reasons.push('no keyword matched — default severity for type ' + typeInfo.type);
    ticket.type = typeInfo.type;
    ticket.severity = sevInfo.severity;
    ticket.urgency = urgencyFor(sevInfo.severity, text);
    ticket.priority = PRIORITIES[sevInfo.severity];
    ticket.slaDue = slaDueFor(sevInfo.severity, ticket.createdAt);
    ticket.status = 'triaging';
    addHistory(ticket, 'triage',
      'type ' + ticket.type + ', severity ' + ticket.severity +
      ', priority ' + ticket.priority + ', SLA due ' + ticket.slaDue +
      ' (' + reasons.join('; ') + ')');
    return {
      type: ticket.type,
      severity: ticket.severity,
      urgency: ticket.urgency,
      priority: ticket.priority,
      slaDue: ticket.slaDue,
      reasons: reasons,
    };
  }

  // ── Diagnosis ────────────────────────────────────────────────

  var DIAGNOSIS_CAUSE_BY_TYPE = {
    technical: { en: 'Possible platform or treatment issue — to be confirmed with the client', es: 'Posible problema de plataforma o de tratamiento — a confirmar con el cliente' },
    billing: { en: 'Possible duplicate or incorrect charge — to be verified against the payment record', es: 'Posible cobro duplicado o incorrecto — a verificar con el registro de pagos' },
    schedule: { en: 'Schedule change requested — to be checked against the current timetable', es: 'Cambio de horario solicitado — a verificar con el horario actual' },
    content: { en: 'Possible missing or faulty lesson material — to be checked in the course files', es: 'Posible material de lección faltante o defectuoso — a verificar en los archivos del curso' },
    access: { en: 'Possible account access problem — to be confirmed with the client', es: 'Posible problema de acceso a la cuenta — a confirmar con el cliente' },
    other: { en: 'Issue not yet classified — more detail needed from the client', es: 'Problema aún sin clasificar — se necesita más detalle del cliente' },
  };

  var DIAGNOSIS_NEXT_STEPS = {
    technical: [
      { en: 'Ask the client to retry from another device or browser', es: 'Pedir al cliente que reintente desde otro dispositivo o navegador' },
      { en: 'Check the platform or treatment status', es: 'Revisar el estado de la plataforma o del tratamiento' },
      { en: 'Escalate to the platform team if the problem persists', es: 'Escalar al equipo de plataforma si el problema persiste' },
    ],
    billing: [
      { en: 'Verify the charge in the payment record', es: 'Verificar el cobro en el registro de pagos' },
      { en: 'Confirm whether the second charge is a duplicate', es: 'Confirmar si el segundo cobro es un duplicado' },
      { en: 'Issue a refund or correction if the duplicate is confirmed', es: 'Emitir un reembolso o corrección si se confirma el duplicado' },
    ],
    schedule: [
      { en: 'Check the current timetable', es: 'Revisar el horario actual' },
      { en: 'Offer the available alternative slots', es: 'Ofrecer los huecos alternativos disponibles' },
      { en: 'Confirm the change with the client', es: 'Confirmar el cambio con el cliente' },
    ],
    content: [
      { en: 'Check the lesson file', es: 'Revisar el archivo de la lección' },
      { en: 'Re-upload or replace the audio if needed', es: 'Volver a subir o reemplazar el audio si hace falta' },
      { en: 'Ask the client to retry the lesson', es: 'Pedir al cliente que reintente la lección' },
    ],
    access: [
      { en: 'Reset the password', es: 'Restablecer la contraseña' },
      { en: 'Confirm the account email with the client', es: 'Confirmar el correo de la cuenta con el cliente' },
      { en: 'Check whether the account is locked', es: 'Revisar si la cuenta está bloqueada' },
    ],
    other: [
      { en: 'Ask the client for more detail', es: 'Pedir más detalle al cliente' },
      { en: 'Escalate to a human operator if the issue stays unclear', es: 'Escalar a un operador humano si el problema sigue sin estar claro' },
    ],
  };

  function diagnoseTicket(ticket, answers) {
    if (!ticket) return { ok: false, error: 'ticket is required' };
    var a = answers || {};
    var fields = [
      { key: 'whatHappened', label: { en: 'what happened', es: 'qué pasó' } },
      { key: 'whenItStarted', label: { en: 'when it started', es: 'cuándo empezó' } },
      { key: 'stepsTried', label: { en: 'steps already tried', es: 'pasos ya intentados' } },
      { key: 'deviceOrContext', label: { en: 'device or context', es: 'dispositivo o contexto' } },
    ];
    var evidence = [];
    var gaps = [];
    fields.forEach(function (f) {
      var v = (a[f.key] || '').trim();
      if (v) evidence.push({ field: f.key, value: v });
      else gaps.push(f);
    });
    var cause = DIAGNOSIS_CAUSE_BY_TYPE[ticket.type] || DIAGNOSIS_CAUSE_BY_TYPE.other;
    var steps = (DIAGNOSIS_NEXT_STEPS[ticket.type] || DIAGNOSIS_NEXT_STEPS.other)
      .map(function (s) { return s; });
    var diagnosis = {
      cause: cause,
      evidence: evidence,
      gaps: gaps.map(function (g) { return g.key; }),
      gapsLabel: gaps,
      nextSteps: steps,
      reproduced: Boolean((a.whatHappened || '').trim() && (a.stepsTried || '').trim()),
    };
    ticket.diagnosis = diagnosis;
    ticket.status = 'diagnosing';
    addHistory(ticket, 'diagnosis',
      'cause (hypothesis): ' + cause.en +
      ' — evidence: ' + evidence.length + ' item(s)' +
      (gaps.length ? ' — missing info: ' + gaps.map(function (g) { return g.key; }).join(', ') : ''));
    return { diagnosis: diagnosis };
  }

  // ── Resolution ───────────────────────────────────────────────

  function resolveTicket(ticket, resolution) {
    if (!ticket) return { ok: false, error: 'ticket is required' };
    var r = resolution || {};
    var steps = Array.isArray(r.steps) ? r.steps : [];
    var text = (r.text || '').trim();
    if (!steps.length && !text) {
      return { ok: false, error: 'resolution needs steps or a text' };
    }
    var res = {
      steps: steps,
      escalated: Boolean(r.escalated),
      text: text,
    };
    ticket.resolution = res;
    ticket.escalated = res.escalated;
    ticket.status = 'resolved';
    ticket.resolvedAt = new Date().toISOString();
    addHistory(ticket, 'resolution',
      (res.escalated ? 'escalated to a human operator — ' : 'resolved — ') +
      (text || steps.join('; ')));
    return { ticket: ticket, resolution: res };
  }

  // ── Follow-up ────────────────────────────────────────────────

  function followUpTicket(ticket, satisfaction) {
    if (!ticket) return { ok: false, error: 'ticket is required' };
    var s = Math.max(1, Math.min(5, Math.round(Number(satisfaction) || 0) || 0));
    if (!s) return { ok: false, error: 'satisfaction must be 1..5' };
    var rendered = renderTemplate('follow-up', 'en', { name: ticket.clientName, ticketId: ticket.id });
    var followup = {
      message: rendered.ok ? rendered.text : '',
      satisfaction: s,
      confirmed: s >= 4,
    };
    ticket.satisfaction = s;
    ticket.followup = followup;
    addHistory(ticket, 'follow-up',
      'client satisfaction ' + s + '/5' + (followup.confirmed ? ' — resolution confirmed' : ' — resolution NOT confirmed'));
    return { followup: followup };
  }

  // ── Day-30 recheck ───────────────────────────────────────────

  function scheduleRecheck(client, deliveredAt, now) {
    if (!client || !client.id) return { ok: false, error: 'client with an id is required' };
    var delivered = deliveredAt ? new Date(deliveredAt) : null;
    if (!delivered || isNaN(delivered.getTime())) {
      return { ok: false, error: 'a valid deliveredAt date is required' };
    }
    recheckCounter += 1;
    var recheck = {
      id: 'R-' + recheckCounter,
      clientId: client.id,
      clientName: client.name || null,
      deliveredAt: delivered.toISOString(),
      scheduledFor: new Date(delivered.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      status: 'scheduled',
      createdAt: (now ? new Date(now) : new Date()).toISOString(),
    };
    return { recheck: recheck };
  }

  // ── Feedback to Cerebro Digital ──────────────────────────────

  function recordFeedback(ticket, category, note) {
    if (!ticket || !ticket.id) return { ok: false, error: 'ticket is required' };
    var cat = FEEDBACK_CATEGORIES.indexOf(category) !== -1 ? category : 'other';
    var n = (note || '').trim();
    if (!n) return { ok: false, error: 'feedback note is required' };
    feedbackCounter += 1;
    var feedback = {
      id: 'F-' + feedbackCounter,
      ticketId: ticket.id,
      category: cat,
      note: n,
      sentToCerebro: true,
      createdAt: new Date().toISOString(),
    };
    return { feedback: feedback };
  }

  // ── Metrics ──────────────────────────────────────────────────

  function computeSupportMetrics(tickets, rechecks, feedbacks, now) {
    var list = tickets || [];
    var at = now ? new Date(now) : new Date();
    var openStatuses = ['open', 'triaging', 'diagnosing', 'resolving', 'waiting-client'];
    var byStatus = {};
    var byType = {};
    var bySeverity = {};
    var open = 0;
    var resolved = 0;
    var slaBreached = 0;
    var resolutionHours = [];
    var satisfactionSum = 0;
    var satisfactionCount = 0;
    list.forEach(function (t) {
      byStatus[t.status] = (byStatus[t.status] || 0) + 1;
      byType[t.type] = (byType[t.type] || 0) + 1;
      bySeverity[t.severity] = (bySeverity[t.severity] || 0) + 1;
      if (openStatuses.indexOf(t.status) !== -1) open++;
      if (t.status === 'resolved' || t.status === 'closed') resolved++;
      if (isSlaBreached(t, at)) slaBreached++;
      if ((t.status === 'resolved' || t.status === 'closed') && t.resolvedAt && t.createdAt) {
        var h = (new Date(t.resolvedAt) - new Date(t.createdAt)) / (1000 * 60 * 60);
        if (!isNaN(h) && h >= 0) resolutionHours.push(h);
      }
      if (typeof t.satisfaction === 'number') {
        satisfactionSum += t.satisfaction;
        satisfactionCount++;
      }
    });
    var avgResolutionHours = resolutionHours.length
      ? Math.round((resolutionHours.reduce(function (a, b) { return a + b; }, 0) / resolutionHours.length) * 10) / 10
      : null;
    var satisfactionAvg = satisfactionCount
      ? Math.round((satisfactionSum / satisfactionCount) * 10) / 10
      : null;
    var rechecksPending = 0;
    var rechecksDone = 0;
    (rechecks || []).forEach(function (r) {
      if (r.status === 'scheduled') rechecksPending++;
      if (r.status === 'done') rechecksDone++;
    });
    return {
      open: open,
      byStatus: byStatus,
      byType: byType,
      bySeverity: bySeverity,
      slaBreached: slaBreached,
      resolved: resolved,
      avgResolutionHours: avgResolutionHours,
      satisfactionAvg: satisfactionAvg,
      rechecksPending: rechecksPending,
      rechecksDone: rechecksDone,
      feedbackCount: (feedbacks || []).length,
    };
  }

  // ── Templates (EN/ES) ────────────────────────────────────────

  var TEMPLATES = {
    'acknowledgement': {
      en: 'Hi {name}, thanks for writing — we received your message about ticket {ticketId} and a support specialist is already looking into it. We will reply here as soon as we have an update.',
      es: 'Hola {name}, gracias por escribir — recibimos tu mensaje sobre el ticket {ticketId} y un especialista de soporte ya lo está revisando. Te responderemos aquí en cuanto tengamos novedades.',
    },
    'diagnosis-request': {
      en: 'Hi {name}, to diagnose ticket {ticketId} we need a bit more detail: what happened, when it started, and what you already tried. Reply here with those details and we will continue.',
      es: 'Hola {name}, para diagnosticar el ticket {ticketId} necesitamos un poco más de detalle: qué pasó, cuándo empezó y qué ya intentaste. Responde aquí con esos datos y seguimos.',
    },
    'resolution': {
      en: 'Hi {name}, ticket {ticketId} is resolved: {resolution}. If anything still does not work, reply here and we will reopen it.',
      es: 'Hola {name}, el ticket {ticketId} está resuelto: {resolution}. Si algo sigue sin funcionar, responde aquí y lo reabrimos.',
    },
    'follow-up': {
      en: 'Hi {name}, a quick check on ticket {ticketId}: is everything working well now? Reply with a number from 1 to 5 to rate how satisfied you are.',
      es: 'Hola {name}, una revisión rápida del ticket {ticketId}: ¿todo funciona bien ahora? Responde con un número del 1 al 5 para calificar tu satisfacción.',
    },
    'recheck': {
      en: 'Hi {name}, it has been 30 days since your delivery — this is your scheduled recheck for ticket {ticketId}. Is everything still working well?',
      es: 'Hola {name}, han pasado 30 días desde tu entrega — esta es tu revisión programada del ticket {ticketId}. ¿Todo sigue funcionando bien?',
    },
  };

  function renderTemplate(templateId, lang, vars) {
    var tpl = TEMPLATES[templateId];
    if (!tpl) return { ok: false, error: 'unknown template: ' + templateId };
    var l = lang === 'es' ? 'es' : 'en';
    var v = vars || {};
    var text = tpl[l] || tpl.en;
    text = text.replace(/\{name\}/g, v.name || '');
    text = text.replace(/\{ticketId\}/g, v.ticketId || '');
    text = text.replace(/\{resolution\}/g, v.resolution || (l === 'es'
      ? 'la solución ya fue aplicada'
      : 'the fix has been applied'));
    return { ok: true, text: text };
  }

  // ── Inbound chat classification + reply ──────────────────────

  var SPANISH_WORDS = ['hola', 'gracias', 'quiero', 'necesito', 'problema', 'cuando', 'como', 'por favor', 'buenos', 'tengo', 'puedo', 'sesion', 'leccion', 'horario', 'cobro', 'tambien', 'estoy', 'puedes'];

  function detectLang(text) {
    var norm = normalize(text || '');
    if (/[áéíóúñ¿¡]/.test(text || '')) return 'es';
    for (var i = 0; i < SPANISH_WORDS.length; i++) {
      if (containsPhrase(norm, SPANISH_WORDS[i])) return 'es';
    }
    return 'en';
  }

  var INTENT_RULES = [
    { intent: 'escalate', phrases: ['hablar con un humano', 'humano', 'human', 'supervisor', 'manager', 'gerente', 'escalar', 'escalate', 'quiero hablar con alguien', 'talk to a person', 'agent', 'agente', 'persona real'] },
    { intent: 'thanks', phrases: ['gracias', 'thanks', 'thank you', 'perfecto', 'genial', 'great', 'resuelto', 'funciona', 'works now', 'muchas gracias'] },
    { intent: 'problem', phrases: ['no puedo', 'no funciona', 'error', 'problema', 'problem', 'doesnt work', 'not working', 'reaccion', 'cobrado', 'charged', 'ayuda', 'help', 'no entra', 'no carga', 'broken', 'no se escucha', 'no se ve'] },
    { intent: 'followup', phrases: ['sigue', 'still', 'todavia', 'again', 'de nuevo', 'update', 'novedades', 'alguna novedad', 'any news', 'que paso con'] },
    { intent: 'question', phrases: ['cuando', 'when', 'como', 'how', 'donde', 'where', 'cuanto', 'how much', 'duda', 'pregunta', 'cual', 'which'] },
    { intent: 'greeting', phrases: ['hola', 'hello', 'hi', 'buenos dias', 'good morning', 'buenas tardes', 'good afternoon', 'buenas'] },
  ];

  function classifyMessage(text) {
    var norm = normalize(text);
    var lang = detectLang(text);
    if (!norm) return { intent: 'other', lang: lang };
    for (var i = 0; i < INTENT_RULES.length; i++) {
      var rule = INTENT_RULES[i];
      for (var j = 0; j < rule.phrases.length; j++) {
        if (containsPhrase(norm, rule.phrases[j])) {
          return { intent: rule.intent, lang: lang };
        }
      }
    }
    if ((text || '').indexOf('?') !== -1) return { intent: 'question', lang: lang };
    return { intent: 'other', lang: lang };
  }

  function composeReply(ticket, message, lang) {
    var cls = classifyMessage(message);
    var l = lang || cls.lang;
    l = l === 'es' ? 'es' : 'en';
    var vars = {
      name: ticket ? ticket.clientName : '',
      ticketId: ticket ? ticket.id : '',
    };
    var text;
    if (cls.intent === 'escalate') {
      text = l === 'es'
        ? 'Entendido, ' + (vars.name || '') + ' — paso tu caso a un operador humano. Tu ticket es ' + (vars.ticketId || 'nuevo') + ' y te atenderán por este mismo canal.'
        : 'Understood' + (vars.name ? ', ' + vars.name : '') + ' — I am passing your case to a human operator. Your ticket is ' + (vars.ticketId || 'new') + ' and they will reach you on this same channel.';
      if (ticket) {
        ticket.escalated = true;
        addHistory(ticket, 'escalation', 'client asked for a human operator');
      }
      return { text: text, via: 'rules', intent: 'escalate' };
    }
    if (cls.intent === 'thanks') {
      text = l === 'es'
        ? '¡De nada, ' + (vars.name || '') + '! Si algo más surge, escríbenos por aquí.'
        : 'You are welcome' + (vars.name ? ', ' + vars.name : '') + '! If anything else comes up, write to us here.';
      return { text: text, via: 'rules', intent: 'thanks' };
    }
    if (cls.intent === 'greeting') {
      text = l === 'es'
        ? 'Hola' + (vars.name ? ', ' + vars.name : '') + ', soy el asistente de soporte. Cuéntame qué problema tienes con tu entrega y abro un ticket para ti.'
        : 'Hi' + (vars.name ? ', ' + vars.name : '') + ', I am the support assistant. Tell me what problem you have with your delivery and I will open a ticket for you.';
      return { text: text, via: 'rules', intent: 'greeting' };
    }
    if (!ticket) {
      text = l === 'es'
        ? 'Gracias por escribir. Cuéntame qué pasó con tu entrega (qué, cuándo y qué ya intentaste) y abro un ticket de soporte para ti.'
        : 'Thanks for writing. Tell me what happened with your delivery (what, when, and what you already tried) and I will open a support ticket for you.';
      return { text: text, via: 'rules', intent: cls.intent };
    }
    var templateId = 'acknowledgement';
    if (ticket.status === 'resolved' || ticket.status === 'closed') templateId = 'follow-up';
    else if (ticket.status === 'diagnosing' || ticket.status === 'waiting-client') templateId = 'diagnosis-request';
    var rendered = renderTemplate(templateId, l, vars);
    return { text: rendered.ok ? rendered.text : '', via: 'rules', intent: cls.intent };
  }

  return {
    SLA_HOURS: SLA_HOURS,
    SEVERITIES: SEVERITIES,
    STATUSES: STATUSES,
    ISSUE_TYPES: ISSUE_TYPES,
    PRIORITIES: PRIORITIES,
    FEEDBACK_CATEGORIES: FEEDBACK_CATEGORIES,
    TEMPLATES: TEMPLATES,
    WHATSAPP_DEMO_LABEL: WHATSAPP_DEMO_LABEL,
    normalize: normalize,
    resetCounters: resetCounters,
    detectType: detectType,
    detectSeverity: detectSeverity,
    urgencyFor: urgencyFor,
    slaDueFor: slaDueFor,
    isSlaBreached: isSlaBreached,
    addHistory: addHistory,
    createTicket: createTicket,
    triageTicket: triageTicket,
    diagnoseTicket: diagnoseTicket,
    resolveTicket: resolveTicket,
    followUpTicket: followUpTicket,
    scheduleRecheck: scheduleRecheck,
    recordFeedback: recordFeedback,
    computeSupportMetrics: computeSupportMetrics,
    renderTemplate: renderTemplate,
    detectLang: detectLang,
    classifyMessage: classifyMessage,
    composeReply: composeReply,
  };
}));
