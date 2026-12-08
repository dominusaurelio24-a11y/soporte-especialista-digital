/**
 * tests/mcp.test.js — MCP server (stdio JSON-RPC) for the Soporte V1:
 * initialize, tools/list (4 tools), tools/call for each tool, unknown
 * tool → -32602, unknown method → -32601, plus a stdio smoke test.
 *
 * Run: node --test tests/mcp.test.js
 */

'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var path = require('path');
var spawn = require('child_process').spawn;
var mcp = require('../server/mcp-soporte.js');

var MCP_PATH = path.join(__dirname, '..', 'server', 'mcp-soporte.js');

test('initialize returns the protocol version and server info', function () {
  var res = mcp.handleRequest({
    jsonrpc: '2.0', id: 1, method: 'initialize',
    params: { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 't', version: '0' } },
  });
  assert.strictEqual(res.result.protocolVersion, '2024-11-05');
  assert.strictEqual(res.result.serverInfo.name, 'soporte-catalogue');
  assert.strictEqual(res.result.serverInfo.version, '1.0.0');
  assert.deepStrictEqual(res.result.capabilities, { tools: {} });
});

test('tools/list exposes the 4 support tools', function () {
  var res = mcp.handleRequest({ jsonrpc: '2.0', id: 1, method: 'tools/list' });
  var names = res.result.tools.map(function (t) { return t.name; });
  assert.deepStrictEqual(names.sort(),
    ['support-catalog', 'support-metrics', 'support-templates', 'support-triage']);
  res.result.tools.forEach(function (t) {
    assert.ok(t.description, 'tool without description: ' + t.name);
    assert.ok(t.inputSchema, 'tool without inputSchema: ' + t.name);
  });
});

test('support-catalog returns both demo businesses with services and SLA', function () {
  var cats = mcp.listCatalog();
  assert.strictEqual(cats.length, 2);
  assert.strictEqual(cats[0].business.name, 'Academia Focus English');
  assert.strictEqual(cats[1].business.name, 'Clínica Estética Bella Piel');
  assert.strictEqual(cats[0].services.length, 3);
  assert.strictEqual(cats[1].services.length, 3);
  assert.deepStrictEqual(cats[0].support.slaHours, { critical: 4, high: 8, medium: 24, low: 72 });
});

test('tools/call support-catalog returns structured content', function () {
  var res = mcp.handleRequest({
    jsonrpc: '2.0', id: 2, method: 'tools/call',
    params: { name: 'support-catalog', arguments: {} },
  });
  assert.ok(res.result.content[0].text.indexOf('Academia Focus English') !== -1);
  assert.strictEqual(res.result.structuredContent.result.length, 2);
});

test('support-triage classifies a platform problem as technical/high/P2', function () {
  var out = mcp.triageProblem({
    subject: 'No puedo entrar a la plataforma',
    description: 'Pongo mi correo y me da error.',
  });
  assert.strictEqual(out.ticket.type, 'technical');
  assert.strictEqual(out.ticket.severity, 'high');
  assert.strictEqual(out.triage.priority, 'P2');
  assert.strictEqual(out.triage.type, 'technical');
  assert.ok(out.ticket.slaDue);
});

test('tools/call support-triage works through JSON-RPC', function () {
  var res = mcp.handleRequest({
    jsonrpc: '2.0', id: 3, method: 'tools/call',
    params: { name: 'support-triage', arguments: {
      subject: 'Reacción en la piel tras la sesión',
      description: 'Irritación y dolor.',
    } },
  });
  var out = res.result.structuredContent.result;
  assert.strictEqual(out.triage.severity, 'critical');
  assert.strictEqual(out.triage.priority, 'P1');
});

test('support-triage requires subject and description', function () {
  assert.throws(function () { mcp.triageProblem({ description: 'x' }); }, /subject is required/);
  assert.throws(function () { mcp.triageProblem({ subject: 'x' }); }, /description is required/);
});

test('support-templates returns all 5 templates EN/ES, and one by id', function () {
  var all = mcp.listTemplates({});
  assert.deepStrictEqual(Object.keys(all).sort(),
    ['acknowledgement', 'diagnosis-request', 'follow-up', 'recheck', 'resolution']);
  Object.keys(all).forEach(function (id) {
    assert.ok(all[id].en && all[id].es, 'template ' + id + ' missing a language');
  });
  var one = mcp.listTemplates({ templateId: 'follow-up' });
  assert.strictEqual(one.templateId, 'follow-up');
  assert.ok(one.template.en.indexOf('1 to 5') !== -1);
  assert.throws(function () { mcp.listTemplates({ templateId: 'nope' }); }, /unknown template/);
});

test('tools/call support-templates returns structured content', function () {
  var res = mcp.handleRequest({
    jsonrpc: '2.0', id: 4, method: 'tools/call',
    params: { name: 'support-templates', arguments: { templateId: 'recheck' } },
  });
  assert.ok(res.result.content[0].text.indexOf('30 days') !== -1);
});

test('support-metrics returns the seed metrics (open 4, resolved 2, feedback 2)', function () {
  var m = mcp.listMetrics();
  assert.strictEqual(m.open, 4);
  assert.strictEqual(m.resolved, 2);
  assert.strictEqual(m.feedbackCount, 2);
  assert.strictEqual(m.rechecksPending, 2);
  assert.strictEqual(m.rechecksDone, 1);
  assert.strictEqual(m.satisfactionAvg, 5);
  assert.ok(m.slaBreached >= 2);
});

test('tools/call support-metrics returns structured content', function () {
  var res = mcp.handleRequest({
    jsonrpc: '2.0', id: 5, method: 'tools/call',
    params: { name: 'support-metrics', arguments: {} },
  });
  assert.ok(res.result.content[0].text.indexOf('open') !== -1);
  assert.strictEqual(res.result.structuredContent.result.open, 4);
});

test('unknown tool → -32602', function () {
  var res = mcp.handleRequest({
    jsonrpc: '2.0', id: 6, method: 'tools/call',
    params: { name: 'nope', arguments: {} },
  });
  assert.strictEqual(res.error.code, -32602);
  assert.ok(res.error.message.indexOf('nope') !== -1);
});

test('unknown method → -32601', function () {
  var res = mcp.handleRequest({ jsonrpc: '2.0', id: 7, method: 'resources/list' });
  assert.strictEqual(res.error.code, -32601);
});

test('invalid request (no jsonrpc) → -32600', function () {
  var res = mcp.handleRequest({ id: 8, method: 'tools/list' });
  assert.strictEqual(res.error.code, -32600);
});

test('notifications get no response', function () {
  var res = mcp.handleRequest({ jsonrpc: '2.0', method: 'notifications/initialized' });
  assert.strictEqual(res, null);
});

test('callTool with non-object arguments → -32602', function () {
  assert.throws(function () { mcp.callTool('support-catalog', 'not-an-object'); },
    function (err) { return err.code === -32602; });
});

// ── stdio smoke test ────────────────────────────────────────────

test('stdio smoke: initialize + tools/list + tools/call over the real process', function () {
  return new Promise(function (resolve, reject) {
    var child = spawn(process.execPath, [MCP_PATH], { stdio: ['pipe', 'pipe', 'pipe'] });
    var out = '';
    var timer = setTimeout(function () {
      child.kill();
      reject(new Error('MCP stdio smoke test timed out; output so far: ' + out));
    }, 10000);
    child.stdout.on('data', function (chunk) { out += chunk; });
    child.stderr.on('data', function () { /* logs go to stderr by design */ });
    child.on('error', function (err) { clearTimeout(timer); reject(err); });
    child.on('close', function (code) {
      clearTimeout(timer);
      try {
        assert.strictEqual(code, 0, 'MCP process should exit 0 on stdin end');
        var lines = out.split('\n').filter(function (l) { return l.trim(); });
        assert.strictEqual(lines.length, 3, 'expected 3 responses, got: ' + out);
        var init = JSON.parse(lines[0]);
        var list = JSON.parse(lines[1]);
        var call = JSON.parse(lines[2]);
        assert.strictEqual(init.result.serverInfo.name, 'soporte-catalogue');
        assert.strictEqual(list.result.tools.length, 4);
        assert.ok(call.result.content[0].text.indexOf('Academia Focus English') !== -1);
        resolve();
      } catch (err) { reject(err); }
    });
    var requests = [
      { jsonrpc: '2.0', id: 1, method: 'initialize',
        params: { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'smoke', version: '0' } } },
      { jsonrpc: '2.0', id: 2, method: 'tools/list' },
      { jsonrpc: '2.0', id: 3, method: 'tools/call',
        params: { name: 'support-catalog', arguments: {} } },
    ];
    requests.forEach(function (req) { child.stdin.write(JSON.stringify(req) + '\n'); });
    child.stdin.end();
  });
});
