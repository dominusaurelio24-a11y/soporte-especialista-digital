/**
 * tests/constraints.test.js — Hard constraints on the bundle tree:
 * no Gemini API key material and no reference price anywhere in
 * public/, server/, .kiro/, README.md, VIDEO-GUION.md or render.yaml.
 * (The forbidden strings are built at runtime so this file itself
 * never contains them literally.)
 *
 * The fictional demo prices live only in the catalogs (349/299/…)
 * and are asserted in catalogos.test.js; this file asserts the
 * forbidden strings never appear in the whole bundle.
 *
 * Run: node --test tests/constraints.test.js
 */

'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var fs = require('fs');
var path = require('path');

var ROOT = path.join(__dirname, '..');
var SCAN_DIRS = ['public', 'server', '.kiro'];
var SCAN_FILES = ['README.md', 'VIDEO-GUION.md', 'render.yaml', 'LICENSE', '.gitignore'];
var SKIP_DIRS = { node_modules: true, '.git': true };
var FORBIDDEN = ['AI' + 'za', '12' + '90', '29' + '7'];

function walk(dir, out) {
  fs.readdirSync(dir).forEach(function (entry) {
    var full = path.join(dir, entry);
    var stat = fs.statSync(full);
    if (stat.isDirectory()) {
      if (!SKIP_DIRS[entry]) walk(full, out);
    } else if (stat.isFile()) {
      out.push(full);
    }
  });
  return out;
}

function scannedFiles() {
  var files = [];
  SCAN_DIRS.forEach(function (d) {
    var full = path.join(ROOT, d);
    if (fs.existsSync(full)) walk(full, files);
  });
  SCAN_FILES.forEach(function (f) {
    var full = path.join(ROOT, f);
    if (fs.existsSync(full)) files.push(full);
  });
  return files;
}

test('the scan covers public/, server/, .kiro/ and the bundle docs', function () {
  var files = scannedFiles();
  assert.ok(files.length > 10, 'expected many files scanned, got ' + files.length);
  assert.ok(files.some(function (f) { return f.indexOf(path.join('public', 'js')) !== -1; }));
  assert.ok(files.some(function (f) { return f.indexOf(path.join('server', 'server.js')) !== -1; }));
  assert.ok(files.some(function (f) { return f.indexOf('README.md') !== -1; }));
  assert.ok(files.some(function (f) { return f.indexOf('render.yaml') !== -1; }));
});

FORBIDDEN.forEach(function (needle) {
  test('no forbidden string ' + JSON.stringify(needle) + ' anywhere in the bundle', function () {
    var hits = [];
    scannedFiles().forEach(function (file) {
      var content = fs.readFileSync(file, 'utf8');
      if (content.indexOf(needle) !== -1) hits.push(path.relative(ROOT, file));
    });
    assert.deepStrictEqual(hits, [], 'forbidden string ' + JSON.stringify(needle) + ' found in: ' + hits.join(', '));
  });
});

test('no .env file with a real key is present in the bundle', function () {
  var candidates = ['server/.env', '.env'];
  candidates.forEach(function (rel) {
    assert.ok(!fs.existsSync(path.join(ROOT, rel)), rel + ' must not be committed');
  });
});

test('server/.env.example, if present, contains placeholders only', function () {
  var example = path.join(ROOT, 'server', '.env.example');
  if (!fs.existsSync(example)) return; // absence is a build gap, not a secret leak
  var content = fs.readFileSync(example, 'utf8');
  assert.ok(content.indexOf('AI' + 'za') === -1);
  assert.ok(/GEMINI_API_KEY=\s*(?:\n|$)/.test(content), '.env.example must leave GEMINI_API_KEY empty');
});
