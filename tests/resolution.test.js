/**
 * tests/resolution.test.js — resolveTicket: steps, escalation, status
 * transitions (full flow create → triage → diagnose → resolve).
 *
 * Run: node --test tests/resolution.test.js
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
  assert.strictEqual(res.ok, true);
  return res.ticket;
}

test('resolveTicket with steps and text resolves the ticket', function () {
  var t = makeTicket('El audio de la lección 4 no se escucha');
  var out = soporte.resolveTicket(t, {
    steps: ['Checked the lesson 4 file', 'Re-uploaded the audio track'],
    escalated: false,
    text: 'the lesson 4 audio file was re-uploaded and it plays correctly now',
  });
  assert.ok(out.ticket);
  assert.strictEqual(out.ticket, t);
  assert.strictEqual(t.status, 'resolved');
  assert.deepStrictEqual(out.resolution.steps,
    ['Checked the lesson 4 file', 'Re-uploaded the audio track']);
  assert.strictEqual(out.resolution.escalated, false);
  assert.strictEqual(out.resolution.text, 'the lesson 4 audio file was re-uploaded and it plays correctly now');
  assert.strictEqual(t.resolution, out.resolution);
  assert.ok(t.resolvedAt);
});

test('resolveTicket with escalation marks the ticket escalated', function () {
  var t = makeTicket('Reacción en la piel tras la sesión', 'Dolor e irritación.');
  var out = soporte.resolveTicket(t, {
    steps: ['Referred to a nurse callback'],
    escalated: true,
    text: 'escalated to a human operator — possible post-treatment reaction',
  });
  assert.strictEqual(out.resolution.escalated, true);
  assert.strictEqual(t.escalated, true);
  assert.strictEqual(t.status, 'resolved');
});

test('resolveTicket with steps only (no text) is accepted', function () {
  var t = makeTicket('¿Cuándo es mi próxima sesión?');
  var out = soporte.resolveTicket(t, { steps: ['Checked the appointment book'], escalated: false });
  assert.ok(out.ticket);
  assert.strictEqual(t.status, 'resolved');
  assert.strictEqual(out.resolution.text, '');
});

test('resolveTicket with text only (no steps) is accepted', function () {
  var t = makeTicket('¿Cuándo es mi próxima sesión?');
  var out = soporte.resolveTicket(t, { text: 'the next session was confirmed with the client' });
  assert.ok(out.ticket);
  assert.strictEqual(t.status, 'resolved');
  assert.deepStrictEqual(out.resolution.steps, []);
});

test('resolveTicket with neither steps nor text returns ok:false and keeps the status', function () {
  var t = makeTicket('No puedo entrar a la plataforma');
  var out = soporte.resolveTicket(t, {});
  assert.strictEqual(out.ok, false);
  assert.ok(out.error.indexOf('steps or a text') !== -1);
  assert.strictEqual(t.status, 'open');
  assert.strictEqual(t.resolution, null);
});

test('resolveTicket without a ticket returns ok:false', function () {
  assert.strictEqual(soporte.resolveTicket(null, { text: 'x' }).ok, false);
});

test('resolveTicket adds a resolution history entry', function () {
  var t = makeTicket('No puedo entrar a la plataforma');
  var before = t.history.length;
  soporte.resolveTicket(t, { text: 'password reset and login confirmed' });
  assert.strictEqual(t.history.length, before + 1);
  assert.strictEqual(t.history[t.history.length - 1].event, 'resolution');
});

test('full flow: open → triaging → diagnosing → resolved', function () {
  var t = makeTicket('No puedo entrar a la plataforma');
  assert.strictEqual(t.status, 'open');

  var triage = soporte.triageTicket(t);
  assert.strictEqual(t.status, 'triaging');
  assert.strictEqual(triage.type, 'technical');

  var diag = soporte.diagnoseTicket(t, {
    whatHappened: 'Error al entrar con mi correo',
    whenItStarted: 'Ayer',
    stepsTried: 'Probé con otro navegador',
    deviceOrContext: 'Portátil',
  });
  assert.strictEqual(t.status, 'diagnosing');
  assert.strictEqual(diag.diagnosis.reproduced, true);

  var res = soporte.resolveTicket(t, {
    steps: ['Reset the password', 'Confirmed login with the client'],
    escalated: false,
    text: 'password reset and login confirmed',
  });
  assert.strictEqual(t.status, 'resolved');
  assert.strictEqual(res.resolution.steps.length, 2);

  var follow = soporte.followUpTicket(t, 5);
  assert.strictEqual(follow.followup.confirmed, true);
  assert.strictEqual(t.satisfaction, 5);
  assert.strictEqual(t.history.length, 5); // created, triage, diagnosis, resolution, follow-up
});

test('an escalated flow keeps escalated=true through resolution', function () {
  var t = makeTicket('Reacción en la piel tras la sesión', 'Dolor e irritación.');
  soporte.triageTicket(t);
  soporte.diagnoseTicket(t, {
    whatHappened: 'Reacción con irritación y dolor',
    whenItStarted: 'Ayer por la tarde',
    stepsTried: 'Crema hidratante, sin mejora',
    deviceOrContext: 'Sesión en la clínica',
  });
  t.escalated = true;
  var out = soporte.resolveTicket(t, {
    steps: ['Nurse callback scheduled'],
    escalated: true,
    text: 'escalated to a human operator',
  });
  assert.strictEqual(t.escalated, true);
  assert.strictEqual(out.resolution.escalated, true);
  assert.strictEqual(t.status, 'resolved');
});
