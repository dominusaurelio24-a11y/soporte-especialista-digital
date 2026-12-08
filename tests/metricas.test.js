/**
 * tests/metricas.test.js — computeSupportMetrics: open/byStatus/byType/
 * bySeverity, SLA breach, resolved, avgResolutionHours, satisfactionAvg,
 * rechecks, feedbackCount. Deterministic via an explicit `now`.
 *
 * Run: node --test tests/metricas.test.js
 */

'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var soporte = require('../public/js/soporte.js');

var NOW = new Date('2026-12-07T16:00:00Z');

function ticket(overrides) {
  var base = {
    id: 'T-1', clientId: 'C-1', clientName: 'X', businessId: 'academia',
    channel: 'chat', subject: 's', description: '',
    type: 'technical', severity: 'high', urgency: 'high', priority: 'P2',
    status: 'open', createdAt: '2026-12-07T12:00:00Z',
    slaDue: '2026-12-07T20:00:00.000Z', history: [], resolution: null,
    satisfaction: null,
  };
  Object.keys(overrides || {}).forEach(function (k) { base[k] = overrides[k]; });
  return base;
}

test('empty inputs give zeros and null averages', function () {
  var m = soporte.computeSupportMetrics([], [], [], NOW);
  assert.strictEqual(m.open, 0);
  assert.deepStrictEqual(m.byStatus, {});
  assert.deepStrictEqual(m.byType, {});
  assert.deepStrictEqual(m.bySeverity, {});
  assert.strictEqual(m.slaBreached, 0);
  assert.strictEqual(m.resolved, 0);
  assert.strictEqual(m.avgResolutionHours, null);
  assert.strictEqual(m.satisfactionAvg, null);
  assert.strictEqual(m.rechecksPending, 0);
  assert.strictEqual(m.rechecksDone, 0);
  assert.strictEqual(m.feedbackCount, 0);
});

test('open counts the 5 non-terminal statuses, resolved counts resolved+closed', function () {
  var list = [
    ticket({ id: 'T-1', status: 'open' }),
    ticket({ id: 'T-2', status: 'triaging' }),
    ticket({ id: 'T-3', status: 'diagnosing' }),
    ticket({ id: 'T-4', status: 'resolving' }),
    ticket({ id: 'T-5', status: 'waiting-client' }),
    ticket({ id: 'T-6', status: 'resolved', resolvedAt: '2026-12-07T14:00:00Z' }),
    ticket({ id: 'T-7', status: 'closed', resolvedAt: '2026-12-07T14:00:00Z' }),
  ];
  var m = soporte.computeSupportMetrics(list, [], [], NOW);
  assert.strictEqual(m.open, 5);
  assert.strictEqual(m.resolved, 2);
  assert.strictEqual(m.byStatus.open, 1);
  assert.strictEqual(m.byStatus.triaging, 1);
  assert.strictEqual(m.byStatus.diagnosing, 1);
  assert.strictEqual(m.byStatus.resolving, 1);
  assert.strictEqual(m.byStatus['waiting-client'], 1);
  assert.strictEqual(m.byStatus.resolved, 1);
  assert.strictEqual(m.byStatus.closed, 1);
});

test('byType and bySeverity count every ticket', function () {
  var list = [
    ticket({ id: 'T-1', type: 'technical', severity: 'critical' }),
    ticket({ id: 'T-2', type: 'technical', severity: 'high' }),
    ticket({ id: 'T-3', type: 'billing', severity: 'high' }),
    ticket({ id: 'T-4', type: 'schedule', severity: 'medium' }),
    ticket({ id: 'T-5', type: 'content', severity: 'low' }),
    ticket({ id: 'T-6', type: 'access', severity: 'low' }),
  ];
  var m = soporte.computeSupportMetrics(list, [], [], NOW);
  assert.deepStrictEqual(m.byType,
    { technical: 2, billing: 1, schedule: 1, content: 1, access: 1 });
  assert.deepStrictEqual(m.bySeverity,
    { critical: 1, high: 2, medium: 1, low: 2 });
});

test('slaBreached counts only open tickets past their SLA at the given now', function () {
  var list = [
    ticket({ id: 'T-1', status: 'open', slaDue: '2026-12-07T14:00:00.000Z' }), // breached
    ticket({ id: 'T-2', status: 'open', slaDue: '2026-12-07T20:00:00.000Z' }), // not yet
    ticket({ id: 'T-3', status: 'resolved', slaDue: '2026-12-07T14:00:00.000Z' }), // past but resolved
    ticket({ id: 'T-4', status: 'closed', slaDue: '2026-12-07T14:00:00.000Z' }), // past but closed
  ];
  var m = soporte.computeSupportMetrics(list, [], [], NOW);
  assert.strictEqual(m.slaBreached, 1);
  // Earlier now: nobody breached.
  var m2 = soporte.computeSupportMetrics(list, [], [], new Date('2026-12-07T13:00:00Z'));
  assert.strictEqual(m2.slaBreached, 0);
});

test('avgResolutionHours averages resolvedAt − createdAt in hours, one decimal', function () {
  var list = [
    ticket({ id: 'T-1', status: 'resolved', createdAt: '2026-12-07T10:00:00Z', resolvedAt: '2026-12-07T12:00:00Z' }),
    ticket({ id: 'T-2', status: 'closed', createdAt: '2026-12-07T09:00:00Z', resolvedAt: '2026-12-07T13:00:00Z' }),
    ticket({ id: 'T-3', status: 'open' }), // open: excluded
  ];
  var m = soporte.computeSupportMetrics(list, [], [], NOW);
  assert.strictEqual(m.avgResolutionHours, 3); // (2 + 4) / 2
});

test('avgResolutionHours is null when nothing is resolved', function () {
  var m = soporte.computeSupportMetrics([ticket({ id: 'T-1', status: 'open' })], [], [], NOW);
  assert.strictEqual(m.avgResolutionHours, null);
});

test('satisfactionAvg averages only tickets with a satisfaction score', function () {
  var list = [
    ticket({ id: 'T-1', status: 'resolved', satisfaction: 5 }),
    ticket({ id: 'T-2', status: 'resolved', satisfaction: 3 }),
    ticket({ id: 'T-3', status: 'open', satisfaction: null }),
  ];
  var m = soporte.computeSupportMetrics(list, [], [], NOW);
  assert.strictEqual(m.satisfactionAvg, 4);
});

test('rechecksPending / rechecksDone / feedbackCount', function () {
  var rechecks = [
    { id: 'R-1', status: 'scheduled' },
    { id: 'R-2', status: 'scheduled' },
    { id: 'R-3', status: 'done' },
  ];
  var feedbacks = [{ id: 'F-1' }, { id: 'F-2' }];
  var m = soporte.computeSupportMetrics([], rechecks, feedbacks, NOW);
  assert.strictEqual(m.rechecksPending, 2);
  assert.strictEqual(m.rechecksDone, 1);
  assert.strictEqual(m.feedbackCount, 2);
});

test('metrics are deterministic for the same inputs and now', function () {
  var list = [ticket({ id: 'T-1' }), ticket({ id: 'T-2', status: 'resolved', satisfaction: 4 })];
  var a = soporte.computeSupportMetrics(list, [], [], NOW);
  var b = soporte.computeSupportMetrics(list, [], [], NOW);
  assert.deepStrictEqual(a, b);
});

test('metrics do not mutate the tickets', function () {
  var list = [ticket({ id: 'T-1' })];
  var before = JSON.stringify(list);
  soporte.computeSupportMetrics(list, [], [], NOW);
  assert.strictEqual(JSON.stringify(list), before);
});
