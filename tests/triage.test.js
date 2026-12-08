/**
 * tests/triage.test.js — createTicket validation, keyword type/severity
 * detection (EN + ES), priority, SLA due, triageTicket, classifyMessage
 * and composeReply (rules chat).
 *
 * Run: node --test tests/triage.test.js
 */

'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var soporte = require('../public/js/soporte.js');

var NOW = '2026-12-07T12:00:00Z';

function makeTicket(subject, description) {
  var res = soporte.createTicket({
    clientId: 'C-1', clientName: 'María González', businessId: 'academia',
    channel: 'chat', subject: subject, description: description || '',
  }, NOW);
  assert.strictEqual(res.ok, true, 'ticket should be created: ' + JSON.stringify(res));
  return res.ticket;
}

// ── createTicket validation ─────────────────────────────────────

test('createTicket rejects a missing clientId', function () {
  var res = soporte.createTicket({ clientName: 'X', businessId: 'academia', subject: 'Hola' }, NOW);
  assert.strictEqual(res.ok, false);
  assert.ok(res.error.indexOf('clientId') !== -1);
});

test('createTicket rejects a missing clientName', function () {
  var res = soporte.createTicket({ clientId: 'C-1', businessId: 'academia', subject: 'Hola' }, NOW);
  assert.strictEqual(res.ok, false);
  assert.ok(res.error.indexOf('clientName') !== -1);
});

test('createTicket rejects a missing businessId', function () {
  var res = soporte.createTicket({ clientId: 'C-1', clientName: 'X', subject: 'Hola' }, NOW);
  assert.strictEqual(res.ok, false);
  assert.ok(res.error.indexOf('businessId') !== -1);
});

test('createTicket rejects a missing subject', function () {
  var res = soporte.createTicket({ clientId: 'C-1', clientName: 'X', businessId: 'academia' }, NOW);
  assert.strictEqual(res.ok, false);
  assert.ok(res.error.indexOf('subject') !== -1);
});

test('createTicket rejects several missing fields at once, naming them all', function () {
  var res = soporte.createTicket({}, NOW);
  assert.strictEqual(res.ok, false);
  ['clientId', 'clientName', 'businessId', 'subject'].forEach(function (f) {
    assert.ok(res.error.indexOf(f) !== -1, 'error should name ' + f);
  });
});

test('createTicket defaults the channel to chat and the description to empty', function () {
  var t = makeTicket('No puedo entrar a la plataforma');
  assert.strictEqual(t.channel, 'chat');
  assert.strictEqual(t.description, '');
});

test('createTicket keeps an explicit channel and a supplied id', function () {
  var res = soporte.createTicket({
    id: 'T-9001', clientId: 'C-3', clientName: 'Lucía Fernández',
    businessId: 'bella-piel', channel: 'whatsapp-demo',
    subject: 'Reacción en la piel tras la sesión', description: 'Irritación y dolor.',
  }, NOW);
  assert.strictEqual(res.ok, true);
  assert.strictEqual(res.ticket.id, 'T-9001');
  assert.strictEqual(res.ticket.channel, 'whatsapp-demo');
});

test('a new ticket starts open with no resolution and no satisfaction', function () {
  var t = makeTicket('Quiero cambiar mi horario de clases');
  assert.strictEqual(t.status, 'open');
  assert.strictEqual(t.resolution, null);
  assert.strictEqual(t.satisfaction, null);
  assert.strictEqual(t.escalated, false);
  assert.ok(Array.isArray(t.history));
  assert.strictEqual(t.history.length, 1);
  assert.strictEqual(t.history[0].event, 'created');
});

test('createTicket uses the given now for createdAt', function () {
  var t = makeTicket('¿Cuándo es mi próxima sesión?');
  assert.strictEqual(t.createdAt, new Date(NOW).toISOString());
});

// ── Keyword detection: ES ───────────────────────────────────────

var ES_CASES = [
  // [subject, description, type, severity, priority]
  ['No puedo entrar a la plataforma', 'Pongo mi correo y me da error.', 'technical', 'high', 'P2'],
  ['Reacción en la piel tras la sesión', 'Irritación y dolor, necesito ayuda urgente.', 'technical', 'critical', 'P1'],
  ['Me cobraron dos veces la sesión', 'Solo debería ser un cobro.', 'billing', 'high', 'P2'],
  ['Quiero cambiar mi horario de clases', 'Mi horario actual ya no me sirve.', 'schedule', 'medium', 'P3'],
  ['El audio de la lección 4 no se escucha', 'El video se ve bien, pero no hay sonido.', 'content', 'low', 'P4'],
  ['¿Cuándo es mi próxima sesión?', 'Quiero confirmar el día y la hora.', 'schedule', 'low', 'P4'],
  ['Olvidé mi contraseña, no puedo acceder', 'Necesito recuperar mi cuenta.', 'access', 'high', 'P2'],
];

ES_CASES.forEach(function (c) {
  test('ES: «' + c[0] + '» → ' + c[2] + '/' + c[3] + '/' + c[4], function () {
    var t = makeTicket(c[0], c[1]);
    assert.strictEqual(t.type, c[2]);
    assert.strictEqual(t.severity, c[3]);
    assert.strictEqual(t.priority, c[4]);
  });
});

// ── Keyword detection: EN ───────────────────────────────────────

var EN_CASES = [
  ['I cannot log in to the platform', 'It gives me an error.', 'technical', 'high', 'P2'],
  ['I was charged twice for my session', 'It should be a single charge.', 'billing', 'high', 'P2'],
  ['I need to reschedule my appointment', 'My current slot no longer works.', 'schedule', 'medium', 'P3'],
  ['The lesson audio does not play', 'The video is fine but there is no sound.', 'content', 'low', 'P4'],
  ['I forgot my password', 'I cannot access my account.', 'access', 'high', 'P2'],
  ['When is my next session?', 'I want to confirm the day and time.', 'schedule', 'low', 'P4'],
];

EN_CASES.forEach(function (c) {
  test('EN: «' + c[0] + '» → ' + c[2] + '/' + c[3] + '/' + c[4], function () {
    var t = makeTicket(c[0], c[1]);
    assert.strictEqual(t.type, c[2]);
    assert.strictEqual(t.severity, c[3]);
    assert.strictEqual(t.priority, c[4]);
  });
});

test('unknown text classifies as other/low/P4 (never invented)', function () {
  var t = makeTicket('Hello, I have a question about my delivery');
  assert.strictEqual(t.type, 'other');
  assert.strictEqual(t.severity, 'low');
  assert.strictEqual(t.priority, 'P4');
});

test('detectType/detectSeverity are exposed and accent-insensitive', function () {
  assert.strictEqual(soporte.detectType('Reaccion en la piel').type, 'technical');
  assert.strictEqual(soporte.detectType('Me cobraron dos veces').type, 'billing');
  assert.strictEqual(soporte.detectSeverity('Reaccion en la piel', 'technical').severity, 'critical');
});

// ── Priority + urgency ──────────────────────────────────────────

test('priority maps severity: critical P1, high P2, medium P3, low P4', function () {
  assert.strictEqual(soporte.PRIORITIES.critical, 'P1');
  assert.strictEqual(soporte.PRIORITIES.high, 'P2');
  assert.strictEqual(soporte.PRIORITIES.medium, 'P3');
  assert.strictEqual(soporte.PRIORITIES.low, 'P4');
});

test('urgency: critical is urgent, high is high, medium normal, low low', function () {
  assert.strictEqual(makeTicket('Reacción en la piel, dolor').urgency, 'urgent');
  assert.strictEqual(makeTicket('No puedo entrar a la plataforma').urgency, 'high');
  assert.strictEqual(makeTicket('Quiero cambiar mi horario').urgency, 'normal');
  assert.strictEqual(makeTicket('¿Cuándo es mi próxima sesión?').urgency, 'low');
});

// ── SLA ─────────────────────────────────────────────────────────

test('slaDueFor: critical +4h, high +8h, medium +24h, low +72h (exact)', function () {
  assert.strictEqual(soporte.slaDueFor('critical', NOW), '2026-12-07T16:00:00.000Z');
  assert.strictEqual(soporte.slaDueFor('high', NOW), '2026-12-07T20:00:00.000Z');
  assert.strictEqual(soporte.slaDueFor('medium', NOW), '2026-12-08T12:00:00.000Z');
  assert.strictEqual(soporte.slaDueFor('low', NOW), '2026-12-10T12:00:00.000Z');
});

test('slaDueFor falls back to the low SLA for an unknown severity', function () {
  assert.strictEqual(soporte.slaDueFor('nope', NOW), '2026-12-10T12:00:00.000Z');
});

test('createTicket sets slaDue from severity and createdAt', function () {
  var t = makeTicket('Reacción en la piel tras la sesión', 'Dolor e irritación.');
  assert.strictEqual(t.slaDue, '2026-12-07T16:00:00.000Z');
  var t2 = makeTicket('El audio de la lección 4 no se escucha');
  assert.strictEqual(t2.slaDue, '2026-12-10T12:00:00.000Z');
});

test('isSlaBreached: open ticket past its SLA is breached, future is not', function () {
  var t = makeTicket('No puedo entrar a la plataforma'); // high, due 20:00
  assert.strictEqual(soporte.isSlaBreached(t, '2026-12-07T19:59:59Z'), false);
  assert.strictEqual(soporte.isSlaBreached(t, '2026-12-07T20:00:01Z'), true);
});

test('isSlaBreached: resolved/closed tickets are never breached, even past due', function () {
  var t = makeTicket('No puedo entrar a la plataforma');
  t.status = 'resolved';
  assert.strictEqual(soporte.isSlaBreached(t, '2026-12-08T00:00:00Z'), false);
  t.status = 'closed';
  assert.strictEqual(soporte.isSlaBreached(t, '2026-12-08T00:00:00Z'), false);
});

test('isSlaBreached: a ticket without slaDue is never breached', function () {
  assert.strictEqual(soporte.isSlaBreached({ status: 'open' }, NOW), false);
  assert.strictEqual(soporte.isSlaBreached(null, NOW), false);
});

// ── triageTicket ────────────────────────────────────────────────

test('triageTicket returns type/severity/urgency/priority/slaDue/reasons', function () {
  var t = {
    id: 'T-1', subject: 'Me cobraron dos veces la sesión', description: '',
    createdAt: NOW, status: 'open',
  };
  var triage = soporte.triageTicket(t);
  assert.strictEqual(triage.type, 'billing');
  assert.strictEqual(triage.severity, 'high');
  assert.strictEqual(triage.priority, 'P2');
  assert.strictEqual(triage.slaDue, '2026-12-07T20:00:00.000Z');
  assert.ok(Array.isArray(triage.reasons) && triage.reasons.length > 0);
  assert.ok(triage.reasons[0].indexOf('cobraron') !== -1);
  assert.strictEqual(t.status, 'triaging');
  assert.strictEqual(t.type, 'billing');
  assert.strictEqual(t.history.length, 1);
  assert.strictEqual(t.history[0].event, 'triage');
});

test('triageTicket without a keyword explains the default in reasons', function () {
  var t = { id: 'T-2', subject: 'Hello', description: 'Just saying hi.', createdAt: NOW, status: 'open' };
  var triage = soporte.triageTicket(t);
  assert.strictEqual(triage.type, 'other');
  assert.strictEqual(triage.severity, 'low');
  assert.ok(triage.reasons[0].indexOf('no keyword matched') !== -1);
});

test('triageTicket without a ticket returns ok:false', function () {
  assert.strictEqual(soporte.triageTicket(null).ok, false);
});

// ── classifyMessage / composeReply ──────────────────────────────

test('classifyMessage: problem, escalate, thanks, greeting, question, other', function () {
  assert.strictEqual(soporte.classifyMessage('Hola, no puedo entrar a la plataforma').intent, 'problem');
  assert.strictEqual(soporte.classifyMessage('Quiero hablar con un humano').intent, 'escalate');
  assert.strictEqual(soporte.classifyMessage('Gracias, todo funciona').intent, 'thanks');
  assert.strictEqual(soporte.classifyMessage('Hola').intent, 'greeting');
  assert.strictEqual(soporte.classifyMessage('¿Cuándo es mi próxima sesión?').intent, 'question');
  assert.strictEqual(soporte.classifyMessage('').intent, 'other');
});

test('classifyMessage detects the language (ES vs EN)', function () {
  assert.strictEqual(soporte.classifyMessage('Hola, tengo un problema').lang, 'es');
  assert.strictEqual(soporte.classifyMessage('Hello, I have a problem').lang, 'en');
});

test('composeReply with a ticket answers via rules and names the ticket', function () {
  var t = makeTicket('No puedo entrar a la plataforma');
  var reply = soporte.composeReply(t, 'No puedo entrar a la plataforma', 'es');
  assert.strictEqual(reply.via, 'rules');
  assert.strictEqual(reply.intent, 'problem');
  assert.ok(reply.text.indexOf(t.id) !== -1, 'reply should name the ticket');
  assert.ok(reply.text.indexOf('María González') !== -1, 'reply should name the client');
});

test('composeReply escalate marks the ticket escalated', function () {
  var t = makeTicket('No puedo entrar a la plataforma');
  var reply = soporte.composeReply(t, 'I want to talk to a human', 'en');
  assert.strictEqual(reply.intent, 'escalate');
  assert.strictEqual(t.escalated, true);
  assert.ok(reply.text.indexOf('human operator') !== -1);
});

test('composeReply without a ticket still answers via rules (greeting)', function () {
  var reply = soporte.composeReply(null, 'Hola', 'es');
  assert.strictEqual(reply.via, 'rules');
  assert.strictEqual(reply.intent, 'greeting');
  assert.ok(reply.text.indexOf('asistente de soporte') !== -1);
});

test('constants expose the 6 types, 4 severities and 7 statuses', function () {
  assert.deepStrictEqual(soporte.ISSUE_TYPES.map(function (x) { return x.id; }),
    ['technical', 'billing', 'schedule', 'content', 'access', 'other']);
  assert.deepStrictEqual(soporte.SEVERITIES.map(function (x) { return x.id; }),
    ['low', 'medium', 'high', 'critical']);
  assert.deepStrictEqual(soporte.STATUSES.map(function (x) { return x.id; }),
    ['open', 'triaging', 'diagnosing', 'resolving', 'waiting-client', 'resolved', 'closed']);
  assert.deepStrictEqual(soporte.SLA_HOURS, { critical: 4, high: 8, medium: 24, low: 72 });
});
