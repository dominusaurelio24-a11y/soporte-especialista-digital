/**
 * tests/followup.test.js — followUpTicket (satisfaction 1..5, confirmed
 * flag) and scheduleRecheck (day-30, +30 days exact).
 *
 * Run: node --test tests/followup.test.js
 */

'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var soporte = require('../public/js/soporte.js');

var NOW = '2026-12-07T12:00:00Z';

function makeTicket(subject) {
  var res = soporte.createTicket({
    clientId: 'C-1', clientName: 'María González', businessId: 'academia',
    channel: 'chat', subject: subject, description: '',
  }, NOW);
  assert.strictEqual(res.ok, true);
  return res.ticket;
}

function resolvedTicket() {
  var t = makeTicket('El audio de la lección 4 no se escucha');
  soporte.resolveTicket(t, { text: 'audio re-uploaded, it plays correctly now' });
  return t;
}

// ── followUpTicket ──────────────────────────────────────────────

test('satisfaction 5 confirms the resolution', function () {
  var t = resolvedTicket();
  var out = soporte.followUpTicket(t, 5);
  assert.strictEqual(out.followup.satisfaction, 5);
  assert.strictEqual(out.followup.confirmed, true);
  assert.strictEqual(t.satisfaction, 5);
  assert.strictEqual(t.followup, out.followup);
});

test('satisfaction 4 confirms, 3 and below do not', function () {
  assert.strictEqual(soporte.followUpTicket(resolvedTicket(), 4).followup.confirmed, true);
  assert.strictEqual(soporte.followUpTicket(resolvedTicket(), 3).followup.confirmed, false);
  assert.strictEqual(soporte.followUpTicket(resolvedTicket(), 2).followup.confirmed, false);
  assert.strictEqual(soporte.followUpTicket(resolvedTicket(), 1).followup.confirmed, false);
});

test('the follow-up message names the client and the ticket', function () {
  var t = resolvedTicket();
  var out = soporte.followUpTicket(t, 5);
  assert.ok(out.followup.message.indexOf('María González') !== -1);
  assert.ok(out.followup.message.indexOf(t.id) !== -1);
  assert.ok(out.followup.message.indexOf('1 to 5') !== -1);
});

test('satisfaction is clamped to 1..5 (6 → 5, 0 and missing → 1)', function () {
  assert.strictEqual(soporte.followUpTicket(resolvedTicket(), 6).followup.satisfaction, 5);
  assert.strictEqual(soporte.followUpTicket(resolvedTicket(), 0).followup.satisfaction, 1);
  assert.strictEqual(soporte.followUpTicket(resolvedTicket()).followup.satisfaction, 1);
  assert.strictEqual(soporte.followUpTicket(resolvedTicket(), 0).followup.confirmed, false);
});

test('a non-integer satisfaction is rounded (4.6 → 5)', function () {
  assert.strictEqual(soporte.followUpTicket(resolvedTicket(), 4.6).followup.satisfaction, 5);
});

test('follow-up adds a history entry noting confirmation or not', function () {
  var t = resolvedTicket();
  var before = t.history.length;
  soporte.followUpTicket(t, 2);
  assert.strictEqual(t.history.length, before + 1);
  assert.strictEqual(t.history[t.history.length - 1].event, 'follow-up');
  assert.ok(t.history[t.history.length - 1].note.indexOf('NOT confirmed') !== -1);
});

test('followUpTicket without a ticket returns ok:false', function () {
  assert.strictEqual(soporte.followUpTicket(null, 5).ok, false);
});

// ── scheduleRecheck ─────────────────────────────────────────────

test('scheduleRecheck is deliveredAt + 30 days, exact to the second', function () {
  soporte.resetCounters();
  var out = soporte.scheduleRecheck(
    { id: 'C-1', name: 'María González' }, '2026-11-15T14:00:00Z', NOW);
  assert.ok(out.recheck);
  assert.strictEqual(out.recheck.clientId, 'C-1');
  assert.strictEqual(out.recheck.clientName, 'María González');
  assert.strictEqual(out.recheck.deliveredAt, '2026-11-15T14:00:00.000Z');
  assert.strictEqual(out.recheck.scheduledFor, '2026-12-15T14:00:00.000Z');
  assert.strictEqual(out.recheck.status, 'scheduled');
  assert.strictEqual(out.recheck.createdAt, new Date(NOW).toISOString());
});

test('scheduleRecheck +30 days across a month boundary', function () {
  soporte.resetCounters();
  var out = soporte.scheduleRecheck(
    { id: 'C-5', name: 'Carlos Méndez' }, '2026-10-28T14:00:00Z', NOW);
  assert.strictEqual(out.recheck.scheduledFor, '2026-11-27T14:00:00.000Z');
});

test('recheck ids are sequential after a counter reset', function () {
  soporte.resetCounters();
  var a = soporte.scheduleRecheck({ id: 'C-1' }, '2026-11-15T14:00:00Z', NOW);
  var b = soporte.scheduleRecheck({ id: 'C-2' }, '2026-11-18T14:00:00Z', NOW);
  assert.strictEqual(a.recheck.id, 'R-2001');
  assert.strictEqual(b.recheck.id, 'R-2002');
});

test('scheduleRecheck without a client id returns ok:false', function () {
  assert.strictEqual(soporte.scheduleRecheck(null, '2026-11-15T14:00:00Z', NOW).ok, false);
  assert.strictEqual(soporte.scheduleRecheck({}, '2026-11-15T14:00:00Z', NOW).ok, false);
});

test('scheduleRecheck without a valid deliveredAt returns ok:false', function () {
  assert.strictEqual(soporte.scheduleRecheck({ id: 'C-1' }, null, NOW).ok, false);
  assert.strictEqual(soporte.scheduleRecheck({ id: 'C-1' }, 'not-a-date', NOW).ok, false);
});
