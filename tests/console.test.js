/**
 * tests/console.test.js — console.js renderers/model (pure string
 * builders, no DOM) and dashboard.js pure helpers (buildDashboardModel,
 * formatSlaDate, priorityBadgeClass).
 *
 * Run: node --test tests/console.test.js
 */

'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var consoleLib = require('../public/js/console.js');
var dashboard = require('../public/js/dashboard.js');
var demoData = require('../public/js/demo-data.js');
var soporte = require('../public/js/soporte.js');

var NOW = new Date('2026-12-07T16:00:00Z');

function seeded() {
  return demoData.seedDemoData(NOW);
}

function byId(list, id) {
  return list.filter(function (x) { return x.id === id; })[0];
}

// ── Helpers ─────────────────────────────────────────────────────

test('escapeHtml escapes &, <, >, " and \'', function () {
  assert.strictEqual(consoleLib.escapeHtml('<a href="x">&\'y\'</a>'),
    '&lt;a href=&quot;x&quot;&gt;&amp;&#39;y&#39;&lt;/a&gt;');
  assert.strictEqual(consoleLib.escapeHtml(null), '');
  assert.strictEqual(consoleLib.escapeHtml(5), '5');
});

test('label() reads a bilingual object and passes strings through', function () {
  assert.strictEqual(consoleLib.label({ en: 'Hi', es: 'Hola' }, 'es'), 'Hola');
  assert.strictEqual(consoleLib.label({ en: 'Hi', es: 'Hola' }, 'en'), 'Hi');
  assert.strictEqual(consoleLib.label('plain', 'es'), 'plain');
  assert.strictEqual(consoleLib.label(null, 'en'), '');
});

test('status/type/severity labels are bilingual', function () {
  assert.strictEqual(consoleLib.statusLabel('open', 'en'), 'Open');
  assert.strictEqual(consoleLib.statusLabel('open', 'es'), 'Abierto');
  assert.strictEqual(consoleLib.typeLabel('billing', 'es'), 'Facturación');
  assert.strictEqual(consoleLib.typeLabel('technical', 'en'), 'Technical');
  assert.strictEqual(consoleLib.severityLabel('critical', 'es'), 'Crítica');
  assert.strictEqual(consoleLib.severityLabel('low', 'en'), 'Low');
});

test('formatDate gives YYYY-MM-DD and formatDateTime a UTC timestamp', function () {
  assert.strictEqual(consoleLib.formatDate('2026-12-07T12:00:00Z'), '2026-12-07');
  assert.strictEqual(consoleLib.formatDateTime('2026-12-07T12:00:00Z'), '2026-12-07 12:00 UTC');
  assert.strictEqual(consoleLib.formatDate(''), '');
  assert.strictEqual(consoleLib.formatDateTime(null), '');
});

test('severityBadgeClass and priorityBadgeClass cover every value', function () {
  assert.strictEqual(consoleLib.severityBadgeClass('critical'), 'severity--critical');
  assert.strictEqual(consoleLib.severityBadgeClass('high'), 'severity--high');
  assert.strictEqual(consoleLib.severityBadgeClass('medium'), 'severity--medium');
  assert.strictEqual(consoleLib.severityBadgeClass('low'), 'severity--low');
  assert.strictEqual(consoleLib.priorityBadgeClass('P1'), 'priority__badge--p1');
  assert.strictEqual(consoleLib.priorityBadgeClass('P2'), 'priority__badge--p2');
  assert.strictEqual(consoleLib.priorityBadgeClass('P3'), 'priority__badge--p3');
  assert.strictEqual(consoleLib.priorityBadgeClass('P4'), 'priority__badge--p4');
  assert.strictEqual(dashboard.priorityBadgeClass('P1'), 'priority__badge--p1');
  assert.strictEqual(dashboard.priorityBadgeClass('P4'), 'priority__badge--p4');
});

// ── Flow steps ──────────────────────────────────────────────────

test('FLOW_STEPS lists the 5 support steps in order', function () {
  assert.deepStrictEqual(consoleLib.FLOW_STEPS.map(function (s) { return s.id; }),
    ['triage', 'diagnose', 'resolve', 'followup', 'recheck']);
});

test('renderFlowSteps: an open ticket has step 1 active, none done', function () {
  var t = byId(seeded().tickets, 'T-1001');
  var html = consoleLib.renderFlowSteps(t, 'en');
  assert.ok(html.indexOf('step--active') !== -1);
  assert.ok(html.indexOf('step--done') === -1);
  assert.ok(html.indexOf('Triage') !== -1);
  assert.ok(html.indexOf('Day-30 recheck') !== -1);
});

test('renderFlowSteps: a resolved ticket has 3 steps done, follow-up active', function () {
  var t = byId(seeded().tickets, 'T-1005');
  var html = consoleLib.renderFlowSteps(t, 'en');
  assert.strictEqual((html.match(/step--done/g) || []).length, 3);
  assert.ok(html.indexOf('Follow-up') !== -1);
});

test('renderFlowSteps: a closed ticket has 4 steps done, recheck active', function () {
  var t = byId(seeded().tickets, 'T-1006');
  var html = consoleLib.renderFlowSteps(t, 'en');
  assert.strictEqual((html.match(/step--done/g) || []).length, 4);
});

test('renderFlowSteps renders in Spanish', function () {
  var t = byId(seeded().tickets, 'T-1001');
  var html = consoleLib.renderFlowSteps(t, 'es');
  assert.ok(html.indexOf('Triaje') !== -1);
  assert.ok(html.indexOf('Revisión día 30') !== -1);
});

// ── Services ────────────────────────────────────────────────────

test('renderServices shows the business and its demo prices', function () {
  var html = consoleLib.renderServices('academia', 'en');
  assert.ok(html.indexOf('Academia Focus English') !== -1);
  assert.ok(html.indexOf('US$349') !== -1);
  assert.ok(html.indexOf('demo price') !== -1);
  var htmlEs = consoleLib.renderServices('bella-piel', 'es');
  assert.ok(htmlEs.indexOf('Clínica Estética Bella Piel') !== -1);
  assert.ok(htmlEs.indexOf('US$299') !== -1);
  assert.ok(htmlEs.indexOf('precio de demo') !== -1);
});

// ── Tickets ─────────────────────────────────────────────────────

test('renderTicketCard shows id, subject, client, type, severity, priority, status, SLA', function () {
  var t = byId(seeded().tickets, 'T-1001');
  var html = consoleLib.renderTicketCard(t, 'en', NOW);
  assert.ok(html.indexOf('T-1001') !== -1);
  assert.ok(html.indexOf('No puedo entrar a la plataforma') !== -1);
  assert.ok(html.indexOf('María González') !== -1);
  assert.ok(html.indexOf('Technical') !== -1);
  assert.ok(html.indexOf('High') !== -1);
  assert.ok(html.indexOf('P2') !== -1);
  assert.ok(html.indexOf('Open') !== -1);
  assert.ok(html.indexOf('data-select-ticket="T-1001"') !== -1);
});

test('renderTicketCard flags an SLA breach and an escalation', function () {
  var breached = byId(seeded().tickets, 'T-1002'); // critical, due 14:30, now 16:00
  var html = consoleLib.renderTicketCard(breached, 'en', NOW);
  assert.ok(html.indexOf('SLA breached') !== -1);
  assert.ok(html.indexOf('Escalated') !== -1);
  var fine = byId(seeded().tickets, 'T-1001'); // high, due 20:00
  assert.ok(consoleLib.renderTicketCard(fine, 'en', NOW).indexOf('SLA breached') === -1);
});

test('renderTicketCard escapes HTML in the subject', function () {
  var t = soporte.createTicket({
    clientId: 'C-1', clientName: 'X', businessId: 'academia',
    subject: '<script>alert(1)</script>', description: '',
  }, NOW).ticket;
  var html = consoleLib.renderTicketCard(t, 'en', NOW);
  assert.ok(html.indexOf('<script>') === -1);
  assert.ok(html.indexOf('&lt;script&gt;') !== -1);
});

test('renderTickets renders all tickets, and an empty message when none', function () {
  var data = seeded();
  var html = consoleLib.renderTickets(data, 'en', NOW);
  ['T-1001', 'T-1002', 'T-1003', 'T-1004', 'T-1005', 'T-1006'].forEach(function (id) {
    assert.ok(html.indexOf(id) !== -1, 'missing ' + id);
  });
  assert.strictEqual(consoleLib.renderTickets({ tickets: [] }, 'en', NOW),
    '<p>No tickets yet.</p>');
});

// ── Ticket detail ───────────────────────────────────────────────

test('renderTicketDetail without a ticket asks to select one', function () {
  assert.ok(consoleLib.renderTicketDetail(null, 'en', NOW).indexOf('Select a ticket') !== -1);
  assert.ok(consoleLib.renderTicketDetail(null, 'es', NOW).indexOf('Selecciona un ticket') !== -1);
});

test('renderTicketDetail shows the flow steps, fields and history count', function () {
  var t = byId(seeded().tickets, 'T-1002');
  var html = consoleLib.renderTicketDetail(t, 'en', NOW);
  assert.ok(html.indexOf('T-1002') !== -1);
  assert.ok(html.indexOf('Lucía Fernández') !== -1);
  assert.ok(html.indexOf('Critical') !== -1);
  assert.ok(html.indexOf('P1') !== -1);
  assert.ok(html.indexOf('History (' + t.history.length + ')') !== -1);
  assert.ok(html.indexOf('data-action="triage"') !== -1);
  assert.ok(html.indexOf('data-action="escalate"') !== -1);
  assert.ok(html.indexOf('data-action="close"') !== -1);
});

test('renderTicketDetail shows the diagnosis (evidence + gaps) and the resolution', function () {
  var t2 = byId(seeded().tickets, 'T-1002');
  var html2 = consoleLib.renderTicketDetail(t2, 'en', NOW);
  assert.ok(html2.indexOf('Diagnosis') !== -1);
  assert.ok(html2.indexOf('whatHappened') !== -1);
  assert.ok(html2.indexOf('Reacción en la piel') !== -1);

  var t4 = byId(seeded().tickets, 'T-1004');
  var html4 = consoleLib.renderTicketDetail(t4, 'en', NOW);
  assert.ok(html4.indexOf('Missing info:') !== -1);
  assert.ok(html4.indexOf('stepsTried') !== -1);

  var t5 = byId(seeded().tickets, 'T-1005');
  var html5 = consoleLib.renderTicketDetail(t5, 'en', NOW);
  assert.ok(html5.indexOf('Resolution') !== -1);
  assert.ok(html5.indexOf('re-uploaded') !== -1);
  assert.ok(html5.indexOf('5 / 5') !== -1);
});

// ── Templates / rechecks / feedback / metrics ───────────────────

test('renderTemplates renders all 5 templates with the ticket substituted', function () {
  var t = byId(seeded().tickets, 'T-1001');
  var html = consoleLib.renderTemplates(t, 'en');
  ['acknowledgement', 'diagnosis-request', 'resolution', 'follow-up', 'recheck'].forEach(function (id) {
    assert.ok(html.indexOf(id) !== -1, 'missing template ' + id);
  });
  assert.ok(html.indexOf('María González') !== -1);
  assert.ok(html.indexOf('T-1001') !== -1);
  assert.ok(html.indexOf('{name}') === -1);
});

test('renderRechecks lists rechecks with due dates and status', function () {
  var data = seeded();
  var html = consoleLib.renderRechecks(data, 'en');
  assert.ok(html.indexOf('R-2001') !== -1);
  assert.ok(html.indexOf('2026-12-15') !== -1);
  assert.ok(html.indexOf('María González') !== -1);
  assert.ok(html.indexOf('Done') !== -1); // R-2003
  assert.strictEqual(consoleLib.renderRechecks({ rechecks: [] }, 'en'),
    '<p>No rechecks scheduled.</p>');
});

test('renderFeedback lists feedback with its category and the Cerebro tag', function () {
  var data = seeded();
  var html = consoleLib.renderFeedback(data, 'en');
  assert.ok(html.indexOf('F-3001') !== -1);
  assert.ok(html.indexOf('audio lessons need a pre-delivery check') !== -1);
  assert.ok(html.indexOf('Cerebro Digital') !== -1);
  assert.strictEqual(consoleLib.renderFeedback({ feedbacks: [] }, 'en'),
    '<p>No feedback sent yet.</p>');
});

test('renderMetrics shows every metric and a dash for null values', function () {
  var html = consoleLib.renderMetrics(seeded().metrics, 'en');
  assert.ok(html.indexOf('Open') !== -1);
  assert.ok(html.indexOf('>4<') !== -1); // open = 4
  assert.ok(html.indexOf('>2<') !== -1); // resolved = 2, feedback = 2
  var empty = consoleLib.renderMetrics(
    { open: 0, slaBreached: 0, resolved: 0, avgResolutionHours: null, satisfactionAvg: null,
      rechecksPending: 0, rechecksDone: 0, feedbackCount: 0 }, 'en');
  assert.ok(empty.indexOf('—') !== -1);
});

// ── Chat (local rules engine) ───────────────────────────────────

test('chatReply answers via the local rules engine when no backend is set', async function () {
  var t = byId(seeded().tickets, 'T-1001');
  var reply = await consoleLib.chatReply(t, 'No puedo entrar a la plataforma', 'es');
  assert.strictEqual(reply.via, 'rules');
  assert.ok(reply.text.indexOf('T-1001') !== -1);
});

// ── Dashboard model ─────────────────────────────────────────────

test('buildDashboardModel: 4 open, 2 resolved, 2 breached, 2 pending rechecks', function () {
  var model = dashboard.buildDashboardModel(seeded(), NOW);
  assert.strictEqual(model.openTickets.length, 4);
  assert.strictEqual(model.resolvedTickets.length, 2);
  assert.strictEqual(model.breachedTickets.length, 2);
  assert.strictEqual(model.pendingRechecks.length, 2);
  assert.strictEqual(model.rechecks.length, 3);
  assert.strictEqual(model.feedbacks.length, 2);
  assert.strictEqual(model.metrics.open, 4);
});

test('buildDashboardModel orders open tickets: breached first, then P1 → P4', function () {
  var model = dashboard.buildDashboardModel(seeded(), NOW);
  var ids = model.openTickets.map(function (t) { return t.id; });
  // T-1002 (P1, breached) and T-1004 (P2, breached) come before T-1001 (P2, fine) and T-1003 (P3, fine).
  assert.deepStrictEqual(ids, ['T-1002', 'T-1004', 'T-1001', 'T-1003']);
});

test('formatSlaDate returns a non-empty date string in EN and ES', function () {
  var en = dashboard.formatSlaDate('2026-12-07T20:00:00Z', 'en');
  var es = dashboard.formatSlaDate('2026-12-07T20:00:00Z', 'es');
  assert.ok(en.length > 5);
  assert.ok(es.length > 5);
  assert.strictEqual(dashboard.formatSlaDate('not-a-date', 'en'), '');
});
