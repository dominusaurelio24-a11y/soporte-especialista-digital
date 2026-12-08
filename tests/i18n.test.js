/**
 * tests/i18n.test.js — every key has EN+ES; t/setLang/getLang,
 * toggleLang, detectLang, saved-lang storage.
 *
 * Run: node --test tests/i18n.test.js
 */

'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var i18n = require('../public/js/i18n.js');
var soporte = require('../public/js/soporte.js');

test('every key has a non-empty EN and a non-empty ES string', function () {
  var keys = Object.keys(i18n.STRINGS);
  assert.ok(keys.length > 50, 'expected a large dictionary, got ' + keys.length);
  keys.forEach(function (key) {
    var entry = i18n.STRINGS[key];
    assert.ok(typeof entry.en === 'string' && entry.en.length > 0, 'no EN for ' + key);
    assert.ok(typeof entry.es === 'string' && entry.es.length > 0, 'no ES for ' + key);
  });
});

test('t() translates in both languages', function () {
  assert.strictEqual(i18n.t('nav.console', 'en'), 'Support console');
  assert.strictEqual(i18n.t('nav.console', 'es'), 'Consola de soporte');
  assert.strictEqual(i18n.t('hero.title', 'es'), 'Soporte post-entrega para clientes que ya compraron');
});

test('t() with no language uses the current language', function () {
  i18n.setLang('es');
  assert.strictEqual(i18n.t('nav.console'), 'Consola de soporte');
  i18n.setLang('en');
  assert.strictEqual(i18n.t('nav.console'), 'Support console');
});

test('setLang/getLang switch the language and persist it', function () {
  assert.strictEqual(i18n.setLang('es'), 'es');
  assert.strictEqual(i18n.getLang(), 'es');
  assert.strictEqual(i18n.setLang('en'), 'en');
  assert.strictEqual(i18n.getLang(), 'en');
});

test('setLang normalises unknown languages to en', function () {
  assert.strictEqual(i18n.setLang('fr'), 'en');
  assert.strictEqual(i18n.setLang(''), 'en');
  assert.strictEqual(i18n.setLang(), 'en');
  i18n.setLang('en');
});

test('toggleLang flips es ↔ en', function () {
  assert.strictEqual(i18n.toggleLang('es'), 'en');
  assert.strictEqual(i18n.toggleLang('en'), 'es');
  assert.strictEqual(i18n.toggleLang('fr'), 'es');
});

test('detectLang recognises Spanish navigator locales', function () {
  assert.strictEqual(i18n.detectLang('es-MX'), 'es');
  assert.strictEqual(i18n.detectLang('es'), 'es');
  assert.strictEqual(i18n.detectLang('en-US'), 'en');
  assert.strictEqual(i18n.detectLang(''), 'en');
});

test('getSavedLang/saveLang round-trip through a fake storage', function () {
  var store = {};
  var fake = {
    getItem: function (k) { return store[k] || null; },
    setItem: function (k, v) { store[k] = v; },
  };
  assert.strictEqual(i18n.getSavedLang(fake), null);
  i18n.saveLang('es', fake);
  assert.strictEqual(i18n.getSavedLang(fake), 'es');
  i18n.saveLang('en', fake);
  assert.strictEqual(i18n.getSavedLang(fake), 'en');
});

test('translate() returns empty for an unknown key (never throws)', function () {
  assert.strictEqual(i18n.translate('no.such.key', 'en'), '');
  assert.strictEqual(i18n.t('no.such.key', 'es'), '');
});

test('every engine status has an i18n key', function () {
  soporte.STATUSES.forEach(function (s) {
    assert.ok(i18n.t('status.' + s.id, 'en'), 'missing status.' + s.id + ' EN');
    assert.ok(i18n.t('status.' + s.id, 'es'), 'missing status.' + s.id + ' ES');
  });
});

test('every engine issue type and severity has an i18n key', function () {
  soporte.ISSUE_TYPES.forEach(function (t) {
    assert.ok(i18n.t('type.' + t.id, 'en'));
    assert.ok(i18n.t('type.' + t.id, 'es'));
  });
  soporte.SEVERITIES.forEach(function (s) {
    assert.ok(i18n.t('severity.' + s.id, 'en'));
    assert.ok(i18n.t('severity.' + s.id, 'es'));
  });
});

test('every template and feedback category has an i18n key', function () {
  Object.keys(soporte.TEMPLATES).forEach(function (id) {
    assert.ok(i18n.t('template.' + id, 'en'), 'missing template.' + id);
    assert.ok(i18n.t('template.' + id, 'es'), 'missing template.' + id + ' ES');
  });
  soporte.FEEDBACK_CATEGORIES.forEach(function (c) {
    assert.ok(i18n.t('feedback.' + c, 'en'), 'missing feedback.' + c);
    assert.ok(i18n.t('feedback.' + c, 'es'), 'missing feedback.' + c + ' ES');
  });
});

test('default language is en', function () {
  assert.strictEqual(i18n.DEFAULT_LANG, 'en');
  assert.strictEqual(i18n.STORAGE_KEY, 'soporte-v1-lang');
});
