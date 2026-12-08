/**
 * tests/demo-data.test.js — seedDemoData: 5 clients, 6 tickets
 * T-1001..T-1006 with the brief's types/severities/statuses, 3 rechecks,
 * 2 feedbacks; deterministic; engine-computed numbers.
 *
 * Run: node --test tests/demo-data.test.js
 */

'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var demoData = require('../public/js/demo-data.js');
var soporte = require('../public/js/soporte.js');
var catalog = require('../public/js/catalog.js');
var catalogBellaPiel = require('../public/js/catalog-bella-piel.js');

var NOW = new Date('2026-12-07T16:00:00Z');

function seeded() {
  return demoData.seedDemoData(NOW);
}

function byId(list, id) {
  return list.filter(function (x) { return x.id === id; })[0];
}

// ── Clients ─────────────────────────────────────────────────────

test('the seed builds 5 clients with the brief names and delivery dates', function () {
  var clients = seeded().clients;
  assert.strictEqual(clients.length, 5);
  assert.deepStrictEqual(clients.map(function (c) { return c.name; }), [
    'María González', 'James Carter', 'Lucía Fernández', 'Ana Ruiz', 'Carlos Méndez',
  ]);
  assert.strictEqual(byId(clients, 'C-1').deliveredAt, '2026-11-15T14:00:00Z');
  assert.strictEqual(byId(clients, 'C-2').deliveredAt, '2026-11-18T14:00:00Z');
  assert.strictEqual(byId(clients, 'C-3').deliveredAt, '2026-11-20T14:00:00Z');
  assert.strictEqual(byId(clients, 'C-4').deliveredAt, '2026-11-22T14:00:00Z');
  assert.strictEqual(byId(clients, 'C-5').deliveredAt, '2026-10-28T14:00:00Z');
});

test('every client bought a service that exists in its business catalog', function () {
  seeded().clients.forEach(function (c) {
    var cat = c.businessId === 'academia' ? catalog : catalogBellaPiel;
    assert.ok(cat.getService(c.serviceId), 'unknown service ' + c.serviceId + ' for ' + c.id);
    assert.ok(c.phone.indexOf('(305) 555-') === 0, 'fictional phone for ' + c.id);
    assert.ok(c.email.indexOf('@example.com') !== -1, 'fictional email for ' + c.id);
  });
});

// ── Tickets ─────────────────────────────────────────────────────

test('the seed builds 6 tickets T-1001..T-1006', function () {
  var tickets = seeded().tickets;
  assert.strictEqual(tickets.length, 6);
  assert.deepStrictEqual(tickets.map(function (t) { return t.id; }),
    ['T-1001', 'T-1002', 'T-1003', 'T-1004', 'T-1005', 'T-1006']);
});

var EXPECTED = {
  'T-1001': { client: 'María González', type: 'technical', severity: 'high', priority: 'P2', status: 'open' },
  'T-1002': { client: 'Lucía Fernández', type: 'technical', severity: 'critical', priority: 'P1', status: 'diagnosing' },
  'T-1003': { client: 'James Carter', type: 'schedule', severity: 'medium', priority: 'P3', status: 'open' },
  'T-1004': { client: 'Ana Ruiz', type: 'billing', severity: 'high', priority: 'P2', status: 'resolving' },
  'T-1005': { client: 'María González', type: 'content', severity: 'low', priority: 'P4', status: 'resolved' },
  'T-1006': { client: 'Lucía Fernández', type: 'schedule', severity: 'low', priority: 'P4', status: 'closed' },
};

Object.keys(EXPECTED).forEach(function (id) {
  test(id + ' has the brief type/severity/priority/status/client', function () {
    var t = byId(seeded().tickets, id);
    var e = EXPECTED[id];
    assert.strictEqual(t.clientName, e.client);
    assert.strictEqual(t.type, e.type, id + ' type');
    assert.strictEqual(t.severity, e.severity, id + ' severity');
    assert.strictEqual(t.priority, e.priority, id + ' priority');
    assert.strictEqual(t.status, e.status, id + ' status');
  });
});

test('T-1002 is escalated and has a full diagnosis with no gaps', function () {
  var t = byId(seeded().tickets, 'T-1002');
  assert.strictEqual(t.escalated, true);
  assert.ok(t.diagnosis);
  assert.strictEqual(t.diagnosis.evidence.length, 4);
  assert.deepStrictEqual(t.diagnosis.gaps, []);
  assert.strictEqual(t.diagnosis.reproduced, true);
  assert.strictEqual(t.channel, 'whatsapp-demo');
});

test('T-1004 has a diagnosis with a gap (stepsTried missing, never invented)', function () {
  var t = byId(seeded().tickets, 'T-1004');
  assert.ok(t.diagnosis);
  assert.deepStrictEqual(t.diagnosis.gaps, ['stepsTried']);
  assert.strictEqual(t.diagnosis.reproduced, false);
});

test('T-1005 is resolved with satisfaction 5 and a resolution', function () {
  var t = byId(seeded().tickets, 'T-1005');
  assert.strictEqual(t.satisfaction, 5);
  assert.ok(t.resolution);
  assert.strictEqual(t.resolution.escalated, false);
  assert.strictEqual(t.resolution.steps.length, 3);
  assert.strictEqual(t.resolvedAt, '2026-12-05T15:30:00Z');
});

test('T-1006 is closed with a resolution', function () {
  var t = byId(seeded().tickets, 'T-1006');
  assert.ok(t.resolution);
  assert.strictEqual(t.resolvedAt, '2026-12-04T10:00:00Z');
});

test('every ticket SLA due is engine-computed from its severity and createdAt', function () {
  seeded().tickets.forEach(function (t) {
    assert.strictEqual(t.slaDue, soporte.slaDueFor(t.severity, t.createdAt), t.id);
  });
});

// ── Rechecks ────────────────────────────────────────────────────

test('the seed builds 3 rechecks R-2001..R-2003 with day-30 due dates', function () {
  var rechecks = seeded().rechecks;
  assert.strictEqual(rechecks.length, 3);
  assert.deepStrictEqual(rechecks.map(function (r) { return r.id; }), ['R-2001', 'R-2002', 'R-2003']);
  assert.strictEqual(byId(rechecks, 'R-2001').scheduledFor, '2026-12-15T14:00:00.000Z'); // María 2026-11-15 + 30d
  assert.strictEqual(byId(rechecks, 'R-2002').scheduledFor, '2026-12-18T14:00:00.000Z'); // James 2026-11-18 + 30d
  assert.strictEqual(byId(rechecks, 'R-2003').scheduledFor, '2026-11-27T14:00:00.000Z'); // Carlos 2026-10-28 + 30d
  assert.strictEqual(byId(rechecks, 'R-2001').status, 'scheduled');
  assert.strictEqual(byId(rechecks, 'R-2002').status, 'scheduled');
  assert.strictEqual(byId(rechecks, 'R-2003').status, 'done');
});

test('pendingRechecks returns the 2 scheduled rechecks', function () {
  var data = seeded();
  var pending = demoData.pendingRechecks(data);
  assert.strictEqual(pending.length, 2);
  assert.deepStrictEqual(pending.map(function (r) { return r.id; }), ['R-2001', 'R-2002']);
});

// ── Feedback ────────────────────────────────────────────────────

test('the seed builds 2 feedbacks F-3001/F-3002, both sent to Cerebro', function () {
  var feedbacks = seeded().feedbacks;
  assert.strictEqual(feedbacks.length, 2);
  assert.strictEqual(feedbacks[0].id, 'F-3001');
  assert.strictEqual(feedbacks[0].ticketId, 'T-1005');
  assert.strictEqual(feedbacks[0].category, 'what-to-improve');
  assert.strictEqual(feedbacks[0].note, 'audio lessons need a pre-delivery check');
  assert.strictEqual(feedbacks[1].id, 'F-3002');
  assert.strictEqual(feedbacks[1].ticketId, 'T-1002');
  assert.strictEqual(feedbacks[1].category, 'process-gap');
  assert.strictEqual(feedbacks[1].note, 'post-treatment reaction protocol needs a nurse callback step');
  feedbacks.forEach(function (f) { assert.strictEqual(f.sentToCerebro, true); });
});

// ── Helpers + determinism + metrics ─────────────────────────────

test('openTickets returns the 4 non-terminal tickets', function () {
  var data = seeded();
  assert.strictEqual(demoData.openTickets(data).length, 4);
  assert.deepStrictEqual(
    demoData.openTickets(data).map(function (t) { return t.id; }),
    ['T-1001', 'T-1002', 'T-1003', 'T-1004']);
});

test('breachedTickets at the seed now: T-1002 and T-1004 only', function () {
  var data = seeded();
  var breached = demoData.breachedTickets(data, NOW);
  assert.deepStrictEqual(breached.map(function (t) { return t.id; }), ['T-1002', 'T-1004']);
});

test('seed metrics are engine-computed: open 4, resolved 2, SLA breached 2, satisfaction 5', function () {
  var m = seeded().metrics;
  assert.strictEqual(m.open, 4);
  assert.strictEqual(m.resolved, 2);
  assert.strictEqual(m.slaBreached, 2);
  assert.strictEqual(m.satisfactionAvg, 5);
  assert.strictEqual(m.avgResolutionHours, 2.6); // (4.5 + 0.6667) / 2
  assert.strictEqual(m.rechecksPending, 2);
  assert.strictEqual(m.rechecksDone, 1);
  assert.strictEqual(m.feedbackCount, 2);
  assert.deepStrictEqual(m.byStatus, { open: 2, diagnosing: 1, resolving: 1, resolved: 1, closed: 1 });
  assert.deepStrictEqual(m.byType, { technical: 2, schedule: 2, billing: 1, content: 1 });
  assert.deepStrictEqual(m.bySeverity, { high: 2, critical: 1, medium: 1, low: 2 });
});

test('seed metrics equal a fresh computeSupportMetrics over the same data', function () {
  var data = seeded();
  assert.deepStrictEqual(data.metrics,
    soporte.computeSupportMetrics(data.tickets, data.rechecks, data.feedbacks, NOW));
});

test('the seed is deterministic: seeding twice with the same now gives identical ids and metrics', function () {
  var a = seeded();
  var b = seeded();
  assert.deepStrictEqual(
    a.tickets.map(function (t) { return [t.id, t.type, t.severity, t.status, t.priority, t.slaDue, t.createdAt]; }),
    b.tickets.map(function (t) { return [t.id, t.type, t.severity, t.status, t.priority, t.slaDue, t.createdAt]; }));
  assert.deepStrictEqual(a.rechecks, b.rechecks);
  assert.deepStrictEqual(
    a.feedbacks.map(function (f) { return [f.id, f.ticketId, f.category, f.note, f.sentToCerebro]; }),
    b.feedbacks.map(function (f) { return [f.id, f.ticketId, f.category, f.note, f.sentToCerebro]; }));
  assert.deepStrictEqual(a.metrics, b.metrics);
});

test('clientById finds clients by id and returns null for unknown ids', function () {
  assert.strictEqual(demoData.clientById('C-3').name, 'Lucía Fernández');
  assert.strictEqual(demoData.clientById('C-99'), null);
});
