/**
 * tests/catalogos.test.js — both catalogs (Academia Focus English and
 * Clínica Estética Bella Piel): business info, services with demo prices,
 * SLA hours, channels; catalog as pure data — same engine, different
 * catalog.
 *
 * Run: node --test tests/catalogos.test.js
 */

'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var catalog = require('../public/js/catalog.js');
var catalogBellaPiel = require('../public/js/catalog-bella-piel.js');
var soporte = require('../public/js/soporte.js');

function checkCatalog(cat, expected) {
  // Business info.
  assert.strictEqual(cat.BUSINESS.name, expected.name);
  assert.strictEqual(cat.BUSINESS.nameEs, expected.name);
  assert.ok(cat.BUSINESS.address, 'address missing');
  assert.ok(cat.BUSINESS.phone.indexOf('(305) 555-') === 0, 'phone must be a fictional (305) 555-xxxx');
  assert.strictEqual(cat.BUSINESS.city, 'Miami, FL');
  assert.strictEqual(cat.BUSINESS.type, expected.type);

  // Hours: bilingual label, Sunday closed.
  assert.deepStrictEqual(cat.HOURS.closedDays, [0]);
  assert.ok(cat.HOURS.openDays.indexOf(1) !== -1);
  assert.ok(cat.HOURS.openTime && cat.HOURS.closeTime);
  assert.ok(cat.HOURS.label.en && cat.HOURS.label.es);

  // Support: SLA hours + channels.
  assert.deepStrictEqual(cat.SUPPORT.slaHours, { critical: 4, high: 8, medium: 24, low: 72 });
  assert.deepStrictEqual(cat.SUPPORT.channels, ['chat', 'whatsapp-demo', 'email-demo']);
  assert.deepStrictEqual(cat.SUPPORT.slaHours, soporte.SLA_HOURS);

  // Services.
  assert.strictEqual(cat.SERVICES.length, 3);
  cat.SERVICES.forEach(function (s) {
    assert.ok(s.id, 'service without id');
    assert.ok(s.icon, 'service without icon');
    assert.strictEqual(typeof s.priceUSD, 'number');
    assert.ok(s.priceUSD > 0, 'demo price must be positive');
    assert.ok(s.name.en && s.name.es, 'service without bilingual name: ' + s.id);
    assert.ok(s.description.en && s.description.es, 'service without bilingual description: ' + s.id);
    assert.ok(s.description.en.indexOf('demo price') !== -1, 'EN description must label the demo price: ' + s.id);
    assert.ok(s.description.es.indexOf('precio de demo') !== -1, 'ES description must label the demo price: ' + s.id);
  });
}

test('Academia Focus English catalog: business, hours, services, SLA', function () {
  checkCatalog(catalog, { name: 'Academia Focus English', type: 'english_academy' });
});

test('Clínica Estética Bella Piel catalog: business, hours, services, SLA', function () {
  checkCatalog(catalogBellaPiel, { name: 'Clínica Estética Bella Piel', type: 'aesthetic_clinic' });
});

test('Academia services: 12-week package, conversation club, exam prep (demo prices)', function () {
  var byId = {};
  catalog.listServices().forEach(function (s) { byId[s.id] = s; });
  assert.strictEqual(byId['paquete-12-semanas'].priceUSD, 349);
  assert.strictEqual(byId['paquete-12-semanas'].name.en, '12-Week English Package');
  assert.strictEqual(byId['club-conversacion'].priceUSD, 25);
  assert.strictEqual(byId['preparacion-examen'].priceUSD, 199);
});

test('Bella Piel services: 5-session package, facial, consultation (demo prices)', function () {
  var byId = {};
  catalogBellaPiel.listServices().forEach(function (s) { byId[s.id] = s; });
  assert.strictEqual(byId['paquete-5-sesiones'].priceUSD, 299);
  assert.strictEqual(byId['paquete-5-sesiones'].name.en, '5-Session Treatment Package');
  assert.strictEqual(byId.facial.priceUSD, 89);
  assert.strictEqual(byId.consulta.priceUSD, 49);
});

test('the two catalogs have different businesses, addresses and phones', function () {
  assert.notStrictEqual(catalog.BUSINESS.name, catalogBellaPiel.BUSINESS.name);
  assert.notStrictEqual(catalog.BUSINESS.address, catalogBellaPiel.BUSINESS.address);
  assert.notStrictEqual(catalog.BUSINESS.phone, catalogBellaPiel.BUSINESS.phone);
  assert.notStrictEqual(
    catalog.getService('paquete-12-semanas').priceUSD,
    catalogBellaPiel.getService('paquete-5-sesiones').priceUSD);
});

test('getService returns the service, null for an unknown id', function () {
  assert.strictEqual(catalog.getService('club-conversacion').name.es, 'Club de Conversación');
  assert.strictEqual(catalog.getService('nope'), null);
  assert.strictEqual(catalogBellaPiel.getService('facial').durationMin, 60);
  assert.strictEqual(catalogBellaPiel.getService('nope'), null);
});

test('listServices returns a copy: mutating it does not change the catalog', function () {
  var list = catalog.listServices();
  list.pop();
  assert.strictEqual(catalog.listServices().length, 3);
  assert.strictEqual(catalog.SERVICES.length, 3);
});

test('same engine, different catalog: tickets classify identically for both businesses', function () {
  var base = { clientId: 'C-1', clientName: 'X', subject: 'No puedo entrar a la plataforma', description: '' };
  var a = soporte.createTicket(Object.assign({}, base, { businessId: 'academia' }), '2026-12-07T12:00:00Z');
  var b = soporte.createTicket(Object.assign({}, base, { businessId: 'bella-piel' }), '2026-12-07T12:00:00Z');
  assert.strictEqual(a.ticket.type, b.ticket.type);
  assert.strictEqual(a.ticket.severity, b.ticket.severity);
  assert.strictEqual(a.ticket.priority, b.ticket.priority);
  assert.strictEqual(a.ticket.slaDue, b.ticket.slaDue);
  assert.strictEqual(a.ticket.businessId, 'academia');
  assert.strictEqual(b.ticket.businessId, 'bella-piel');
});

test('the catalogs carry no reference price and no real contact data', function () {
  [catalog, catalogBellaPiel].forEach(function (cat) {
    var dump = JSON.stringify(cat);
    assert.ok(dump.indexOf('12' + '90') === -1);
    assert.ok(dump.indexOf('29' + '7') === -1);
    assert.ok(dump.indexOf('AI' + 'za') === -1);
  });
});
