/**
 * tests/feedback.test.js — recordFeedback: categories, sentToCerebro,
 * ids, validation.
 *
 * Run: node --test tests/feedback.test.js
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

test('the 4 feedback categories are the brief ones', function () {
  assert.deepStrictEqual(soporte.FEEDBACK_CATEGORIES,
    ['what-failed', 'what-to-improve', 'process-gap', 'other']);
});

var CATEGORY_CASES = [
  ['what-failed', 'The platform login failed twice'],
  ['what-to-improve', 'audio lessons need a pre-delivery check'],
  ['process-gap', 'post-treatment reaction protocol needs a nurse callback step'],
  ['other', 'client asked for evening slots'],
];

CATEGORY_CASES.forEach(function (c) {
  test('recordFeedback category ' + c[0] + ' is kept, sentToCerebro true', function () {
    var t = makeTicket('El audio de la lección 4 no se escucha');
    var out = soporte.recordFeedback(t, c[0], c[1]);
    assert.ok(out.feedback);
    assert.strictEqual(out.feedback.ticketId, t.id);
    assert.strictEqual(out.feedback.category, c[0]);
    assert.strictEqual(out.feedback.note, c[1]);
    assert.strictEqual(out.feedback.sentToCerebro, true);
    assert.ok(out.feedback.id.indexOf('F-') === 0);
    assert.ok(out.feedback.createdAt);
  });
});

test('an unknown category falls back to other', function () {
  var t = makeTicket('El audio de la lección 4 no se escucha');
  var out = soporte.recordFeedback(t, 'not-a-category', 'some note');
  assert.strictEqual(out.feedback.category, 'other');
});

test('feedback ids are sequential after a counter reset', function () {
  soporte.resetCounters();
  var t = makeTicket('El audio de la lección 4 no se escucha');
  var a = soporte.recordFeedback(t, 'what-to-improve', 'first note');
  var b = soporte.recordFeedback(t, 'process-gap', 'second note');
  assert.strictEqual(a.feedback.id, 'F-3001');
  assert.strictEqual(b.feedback.id, 'F-3002');
});

test('recordFeedback without a note returns ok:false', function () {
  var t = makeTicket('El audio de la lección 4 no se escucha');
  assert.strictEqual(soporte.recordFeedback(t, 'what-failed', '').ok, false);
  assert.strictEqual(soporte.recordFeedback(t, 'what-failed', '   ').ok, false);
  assert.strictEqual(soporte.recordFeedback(t, 'what-failed').ok, false);
});

test('recordFeedback without a ticket returns ok:false', function () {
  assert.strictEqual(soporte.recordFeedback(null, 'what-failed', 'note').ok, false);
  assert.strictEqual(soporte.recordFeedback({}, 'what-failed', 'note').ok, false);
});

test('the note is trimmed', function () {
  var t = makeTicket('El audio de la lección 4 no se escucha');
  var out = soporte.recordFeedback(t, 'other', '  padded note  ');
  assert.strictEqual(out.feedback.note, 'padded note');
});
