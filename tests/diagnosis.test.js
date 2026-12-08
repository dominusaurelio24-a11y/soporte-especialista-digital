/**
 * tests/diagnosis.test.js — diagnoseTicket: evidence, gaps for missing
 * info (never invented), reproduce flag, cause and next steps by type.
 *
 * Run: node --test tests/diagnosis.test.js
 */

'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var soporte = require('../public/js/soporte.js');

var NOW = '2026-12-07T12:00:00Z';

function makeTicket(subject, description, type) {
  var res = soporte.createTicket({
    clientId: 'C-1', clientName: 'María González', businessId: 'academia',
    channel: 'chat', subject: subject, description: description || '',
  }, NOW);
  assert.strictEqual(res.ok, true);
  if (type) res.ticket.type = type;
  return res.ticket;
}

var FULL = {
  whatHappened: 'No puedo entrar a la plataforma, me da error',
  whenItStarted: 'Ayer por la tarde',
  stepsTried: 'Probé con otro navegador y borré la caché',
  deviceOrContext: 'Portátil, navegador Chrome',
};

test('full answers give 4 evidence items, no gaps, reproduced true', function () {
  var t = makeTicket('No puedo entrar a la plataforma');
  var out = soporte.diagnoseTicket(t, FULL);
  assert.ok(out.diagnosis);
  assert.strictEqual(out.diagnosis.evidence.length, 4);
  assert.deepStrictEqual(out.diagnosis.gaps, []);
  assert.strictEqual(out.diagnosis.reproduced, true);
  assert.strictEqual(t.status, 'diagnosing');
  assert.strictEqual(t.diagnosis, out.diagnosis);
});

test('evidence keeps exactly the values the client gave', function () {
  var t = makeTicket('No puedo entrar a la plataforma');
  var out = soporte.diagnoseTicket(t, FULL);
  var byField = {};
  out.diagnosis.evidence.forEach(function (e) { byField[e.field] = e.value; });
  assert.strictEqual(byField.whatHappened, FULL.whatHappened);
  assert.strictEqual(byField.whenItStarted, FULL.whenItStarted);
  assert.strictEqual(byField.stepsTried, FULL.stepsTried);
  assert.strictEqual(byField.deviceOrContext, FULL.deviceOrContext);
});

test('a missing stepsTried is listed as a gap and reproduced is false', function () {
  var t = makeTicket('Me cobraron dos veces la sesión', '', 'billing');
  var out = soporte.diagnoseTicket(t, {
    whatHappened: 'Doble cobro de la sesión del viernes',
    whenItStarted: 'El viernes, al revisar el extracto',
    stepsTried: '',
    deviceOrContext: 'Tarjeta de la clienta',
  });
  assert.deepStrictEqual(out.diagnosis.gaps, ['stepsTried']);
  assert.strictEqual(out.diagnosis.evidence.length, 3);
  assert.strictEqual(out.diagnosis.reproduced, false);
});

test('all-empty answers give 4 gaps, 0 evidence, reproduced false', function () {
  var t = makeTicket('No puedo entrar a la plataforma');
  var out = soporte.diagnoseTicket(t, {
    whatHappened: '', whenItStarted: '', stepsTried: '', deviceOrContext: '',
  });
  assert.deepStrictEqual(out.diagnosis.gaps,
    ['whatHappened', 'whenItStarted', 'stepsTried', 'deviceOrContext']);
  assert.deepStrictEqual(out.diagnosis.evidence, []);
  assert.strictEqual(out.diagnosis.reproduced, false);
});

test('whitespace-only answers count as missing, not as evidence', function () {
  var t = makeTicket('No puedo entrar a la plataforma');
  var out = soporte.diagnoseTicket(t, {
    whatHappened: '   ', whenItStarted: 'Ayer', stepsTried: ' ', deviceOrContext: 'Móvil',
  });
  assert.ok(out.diagnosis.gaps.indexOf('whatHappened') !== -1);
  assert.ok(out.diagnosis.gaps.indexOf('stepsTried') !== -1);
  assert.strictEqual(out.diagnosis.evidence.length, 2);
});

test('missing info is never invented: no gap value appears in evidence', function () {
  var t = makeTicket('No puedo entrar a la plataforma');
  var out = soporte.diagnoseTicket(t, { whatHappened: 'Error al entrar' });
  assert.strictEqual(out.diagnosis.evidence.length, 1);
  assert.strictEqual(out.diagnosis.evidence[0].value, 'Error al entrar');
  assert.deepStrictEqual(out.diagnosis.gaps, ['whenItStarted', 'stepsTried', 'deviceOrContext']);
});

test('cause and next steps are bilingual and depend on the ticket type', function () {
  var billing = makeTicket('Me cobraron dos veces la sesión', '', 'billing');
  var dBilling = soporte.diagnoseTicket(billing, FULL).diagnosis;
  assert.ok(dBilling.cause.en && dBilling.cause.es);
  assert.ok(dBilling.cause.en.indexOf('charge') !== -1);
  assert.strictEqual(dBilling.nextSteps.length, 3);
  assert.ok(dBilling.nextSteps[0].en && dBilling.nextSteps[0].es);

  var content = makeTicket('El audio de la lección 4 no se escucha', '', 'content');
  var dContent = soporte.diagnoseTicket(content, FULL).diagnosis;
  assert.ok(dContent.cause.en.indexOf('lesson') !== -1);
  assert.notStrictEqual(dContent.cause.en, dBilling.cause.en);
});

test('diagnosis adds a history entry and keeps the ticket type', function () {
  var t = makeTicket('No puedo entrar a la plataforma');
  var before = t.history.length;
  soporte.diagnoseTicket(t, FULL);
  assert.strictEqual(t.history.length, before + 1);
  assert.strictEqual(t.history[t.history.length - 1].event, 'diagnosis');
  assert.strictEqual(t.type, 'technical');
});

test('diagnoseTicket without answers still works (all gaps)', function () {
  var t = makeTicket('No puedo entrar a la plataforma');
  var out = soporte.diagnoseTicket(t);
  assert.strictEqual(out.diagnosis.evidence.length, 0);
  assert.strictEqual(out.diagnosis.gaps.length, 4);
});

test('diagnoseTicket without a ticket returns ok:false', function () {
  assert.strictEqual(soporte.diagnoseTicket(null, FULL).ok, false);
});
