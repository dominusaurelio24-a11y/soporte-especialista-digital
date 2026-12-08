/**
 * tests/templates.test.js — renderTemplate: all 5 templates in EN and ES,
 * placeholders substituted, unknown template → ok:false.
 *
 * Run: node --test tests/templates.test.js
 */

'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var soporte = require('../public/js/soporte.js');

var TEMPLATE_IDS = ['acknowledgement', 'diagnosis-request', 'resolution', 'follow-up', 'recheck'];
var VARS = { name: 'María González', ticketId: 'T-1001', resolution: 'the audio was re-uploaded' };

test('TEMPLATES has exactly the 5 brief templates', function () {
  assert.deepStrictEqual(Object.keys(soporte.TEMPLATES).sort(), TEMPLATE_IDS.slice().sort());
});

TEMPLATE_IDS.forEach(function (id) {
  test('template ' + id + ' renders in EN with name and ticketId substituted', function () {
    var out = soporte.renderTemplate(id, 'en', VARS);
    assert.strictEqual(out.ok, true);
    assert.ok(out.text.indexOf('María González') !== -1, 'EN text should contain the name');
    assert.ok(out.text.indexOf('T-1001') !== -1, 'EN text should contain the ticket id');
    assert.ok(out.text.indexOf('{name}') === -1, 'no {name} placeholder left');
    assert.ok(out.text.indexOf('{ticketId}') === -1, 'no {ticketId} placeholder left');
  });

  test('template ' + id + ' renders in ES with name and ticketId substituted', function () {
    var out = soporte.renderTemplate(id, 'es', VARS);
    assert.strictEqual(out.ok, true);
    assert.ok(out.text.indexOf('María González') !== -1, 'ES text should contain the name');
    assert.ok(out.text.indexOf('T-1001') !== -1, 'ES text should contain the ticket id');
    assert.ok(out.text.indexOf('{name}') === -1, 'no {name} placeholder left');
    assert.ok(out.text.indexOf('{ticketId}') === -1, 'no {ticketId} placeholder left');
  });

  test('template ' + id + ' has both EN and ES source strings', function () {
    var tpl = soporte.TEMPLATES[id];
    assert.ok(tpl.en && tpl.en.length > 10, 'EN source missing for ' + id);
    assert.ok(tpl.es && tpl.es.length > 10, 'ES source missing for ' + id);
    assert.ok(tpl.en.indexOf('{name}') !== -1, 'EN source should use {name}');
    assert.ok(tpl.en.indexOf('{ticketId}') !== -1, 'EN source should use {ticketId}');
  });
});

test('EN and ES texts differ for every template', function () {
  TEMPLATE_IDS.forEach(function (id) {
    assert.notStrictEqual(soporte.TEMPLATES[id].en, soporte.TEMPLATES[id].es, id);
  });
});

test('the resolution template substitutes the {resolution} var', function () {
  var out = soporte.renderTemplate('resolution', 'en', VARS);
  assert.ok(out.text.indexOf('the audio was re-uploaded') !== -1);
  var es = soporte.renderTemplate('resolution', 'es', VARS);
  assert.ok(es.text.indexOf('the audio was re-uploaded') !== -1);
});

test('the resolution template falls back to a default text without a resolution var', function () {
  var out = soporte.renderTemplate('resolution', 'en', { name: 'A', ticketId: 'T-1' });
  assert.strictEqual(out.ok, true);
  assert.ok(out.text.indexOf('the fix has been applied') !== -1);
  assert.ok(out.text.indexOf('{resolution}') === -1);
  var es = soporte.renderTemplate('resolution', 'es', { name: 'A', ticketId: 'T-1' });
  assert.ok(es.text.indexOf('la solución ya fue aplicada') !== -1);
});

test('missing vars render as empty strings, never as placeholders', function () {
  var out = soporte.renderTemplate('acknowledgement', 'en', {});
  assert.strictEqual(out.ok, true);
  assert.ok(out.text.indexOf('{') === -1, 'no placeholder braces left: ' + out.text);
});

test('an unknown template returns ok:false with an error', function () {
  var out = soporte.renderTemplate('no-such-template', 'en', VARS);
  assert.strictEqual(out.ok, false);
  assert.ok(out.error.indexOf('unknown template') !== -1);
  assert.ok(out.error.indexOf('no-such-template') !== -1);
});

test('an unknown language falls back to EN', function () {
  var out = soporte.renderTemplate('follow-up', 'fr', VARS);
  assert.strictEqual(out.ok, true);
  assert.ok(out.text.indexOf('a quick check') !== -1);
});

test('the acknowledgement template greets in the client language', function () {
  var en = soporte.renderTemplate('acknowledgement', 'en', VARS).text;
  var es = soporte.renderTemplate('acknowledgement', 'es', VARS).text;
  assert.ok(en.indexOf('Hi María González') === 0);
  assert.ok(es.indexOf('Hola María González') === 0);
});
