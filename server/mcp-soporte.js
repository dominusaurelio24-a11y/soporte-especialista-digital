/**
 * mcp-soporte.js — MCP server for the Especialista de Soporte V1 (DOM-19)
 *
 * stdio JSON-RPC 2.0 server (MCP protocol 2024-11-05), no external
 * dependencies — same read-only tools registered in
 * .kiro/settings/mcp.json as `soporte-catalogue`:
 *
 *   support-catalog    — the two demo businesses (Academia Focus
 *                        English, Clínica Estética Bella Piel) with
 *                        hours, services and support SLA
 *   support-triage     — triage a described problem (type, severity,
 *                        urgency, priority, SLA due) from the rules
 *                        engine; builds the ticket in memory only,
 *                        it is not stored anywhere
 *   support-templates  — the 5 message templates EN/ES
 *   support-metrics    — the support metrics panel (seeded demo data)
 *
 * The tools read the SAME catalogues and support logic as the
 * backend (catalog.js, catalog-bella-piel.js, soporte.js,
 * demo-data.js), so the MCP panel verifies the catalogue without
 * reading the code. Read-only: no tool writes, books or contacts
 * anything; support-triage only classifies the problem it is
 * given, in memory, in this process.
 *
 * Protocol: newline-delimited JSON on stdin, responses on stdout,
 * logs on stderr only. Handles initialize, notifications/initialized,
 * tools/list and tools/call; unknown methods → -32601, unknown
 * tools → -32602, malformed JSON → -32700.
 *
 * Run (stdio):
 *   node server/mcp-soporte.js
 *
 * Smoke test:
 *   printf '%s\n' '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2024-11-05","capabilities":{},"clientInfo":{"name":"smoke","version":"0"}}}' \
 *     '{"jsonrpc":"2.0","id":2,"method":"tools/list"}' \
 *     '{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"support-catalog","arguments":{}}}' \
 *     | node server/mcp-soporte.js
 */

'use strict';

var catalog = require('../public/js/catalog.js');
var catalogBellaPiel = require('../public/js/catalog-bella-piel.js');
var soporte = require('../public/js/soporte.js');
var demoDataLib = require('../public/js/demo-data.js');

var PROTOCOL_VERSION = '2024-11-05';
var SERVER_INFO = { name: 'soporte-catalogue', version: '1.0.0' };

// ── Tools (pure, exported for tests) ───────────────────────────

function catalogSummary(cat) {
  return {
    business: cat.BUSINESS,
    hours: cat.HOURS,
    services: cat.listServices(),
    support: cat.SUPPORT,
  };
}

function listCatalog() {
  return [catalogSummary(catalog), catalogSummary(catalogBellaPiel)];
}

function triageProblem(args) {
  var subject = args.subject;
  var description = args.description;
  if (!subject || typeof subject !== 'string' || !subject.trim()) {
    throw new Error('subject is required');
  }
  if (!description || typeof description !== 'string' || !description.trim()) {
    throw new Error('description is required');
  }
  var data = {
    clientId: args.clientId || 'demo-client',
    clientName: args.clientName || 'Demo Client',
    // businessId is required by the engine; default to the first
    // business ('academia', the id used by the seed data).
    businessId: args.businessId || 'academia',
    channel: args.channel || 'chat',
    subject: subject,
    description: description,
  };
  var created = soporte.createTicket(data, new Date());
  if (!created.ok) {
    throw new Error('could not create ticket: ' + created.error);
  }
  var ticket = created.ticket;
  var triage = soporte.triageTicket(ticket);
  return { ticket: ticket, triage: triage };
}

function listTemplates(args) {
  if (args && args.templateId) {
    var t = soporte.TEMPLATES[args.templateId];
    if (!t) {
      throw new Error('unknown template: ' + args.templateId);
    }
    return { templateId: args.templateId, template: t };
  }
  return soporte.TEMPLATES;
}

function listMetrics() {
  var data = demoDataLib.seedDemoData(new Date());
  return soporte.computeSupportMetrics(data.tickets, data.rechecks, data.feedbacks);
}

var TOOLS = {
  'support-catalog': {
    name: 'support-catalog',
    description: 'List the two demo businesses (Academia Focus English, Clínica Estética Bella Piel, fictional) with hours, services and support SLA. Read-only.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    run: listCatalog,
  },
  'support-triage': {
    name: 'support-triage',
    description: 'Triage a described post-delivery problem: builds the ticket in memory and returns its type, severity, urgency, priority and SLA due from the rules engine. Read-only (nothing is stored). Arguments: subject (required), description (required), clientId, clientName, businessId, channel.',
    inputSchema: {
      type: 'object',
      properties: {
        subject: { type: 'string' },
        description: { type: 'string' },
        clientId: { type: 'string' },
        clientName: { type: 'string' },
        businessId: { type: 'string' },
        channel: { type: 'string' },
      },
      required: ['subject', 'description'],
      additionalProperties: false,
    },
    run: triageProblem,
  },
  'support-templates': {
    name: 'support-templates',
    description: 'List the 5 support message templates (acknowledgement, diagnosis-request, resolution, follow-up, recheck) in EN/ES. Pass templateId to get one. Read-only.',
    inputSchema: {
      type: 'object',
      properties: { templateId: { type: 'string' } },
      additionalProperties: false,
    },
    run: listTemplates,
  },
  'support-metrics': {
    name: 'support-metrics',
    description: 'List the support metrics panel (open tickets, by status/type/severity, SLA breaches, resolved, satisfaction, rechecks, feedback) from the seeded demo data. Read-only.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    run: listMetrics,
  },
};

function callTool(name, args) {
  var tool = TOOLS[name];
  if (!tool) {
    var err = new Error('Unknown tool: ' + name);
    err.code = -32602;
    throw err;
  }
  if (args && typeof args !== 'object') {
    var argErr = new Error('arguments must be an object');
    argErr.code = -32602;
    throw argErr;
  }
  return tool.run(args || {});
}

// ── JSON-RPC dispatch (pure, exported for tests) ───────────────

function handleRequest(req) {
  if (!req || typeof req !== 'object' || req.jsonrpc !== '2.0' || typeof req.method !== 'string') {
    return { jsonrpc: '2.0', id: (req && typeof req.id !== 'undefined') ? req.id : null,
             error: { code: -32600, message: 'Invalid Request' } };
  }
  var isNotification = typeof req.id === 'undefined';
  var result = null;
  try {
    switch (req.method) {
      case 'initialize': {
        var clientVersion = (req.params && req.params.protocolVersion) || PROTOCOL_VERSION;
        result = {
          protocolVersion: clientVersion,
          capabilities: { tools: {} },
          serverInfo: SERVER_INFO,
        };
        break;
      }
      case 'notifications/initialized':
      case 'notifications/cancelled':
        return null; // notification: no response
      case 'tools/list':
        result = {
          tools: Object.keys(TOOLS).map(function (name) {
            return {
              name: TOOLS[name].name,
              description: TOOLS[name].description,
              inputSchema: TOOLS[name].inputSchema,
            };
          }),
        };
        break;
      case 'tools/call': {
        var params = req.params || {};
        var output = callTool(params.name, params.arguments);
        result = {
          content: [{ type: 'text', text: JSON.stringify(output, null, 2) }],
          structuredContent: { result: output },
        };
        break;
      }
      default:
        if (isNotification) return null;
        return { jsonrpc: '2.0', id: req.id,
                 error: { code: -32601, message: 'Method not found: ' + req.method } };
    }
  } catch (err) {
    if (isNotification) return null;
    return { jsonrpc: '2.0', id: req.id,
             error: { code: err.code || -32603, message: err.message || 'Internal error' } };
  }
  if (isNotification) return null;
  return { jsonrpc: '2.0', id: req.id, result: result };
}

// ── stdio loop ─────────────────────────────────────────────────

function main() {
  var buffer = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', function (chunk) {
    buffer += chunk;
    var idx;
    while ((idx = buffer.indexOf('\n')) !== -1) {
      var line = buffer.slice(0, idx).trim();
      buffer = buffer.slice(idx + 1);
      if (!line) continue;
      var req = null;
      var response = null;
      try {
        req = JSON.parse(line);
      } catch (e) {
        response = { jsonrpc: '2.0', id: null,
                     error: { code: -32700, message: 'Parse error' } };
      }
      if (req !== null) response = handleRequest(req);
      if (response) process.stdout.write(JSON.stringify(response) + '\n');
    }
  });
  process.stdin.on('end', function () { process.exit(0); });
}

if (require.main === module) main();

module.exports = {
  PROTOCOL_VERSION: PROTOCOL_VERSION,
  SERVER_INFO: SERVER_INFO,
  TOOLS: TOOLS,
  listCatalog: listCatalog,
  triageProblem: triageProblem,
  listTemplates: listTemplates,
  listMetrics: listMetrics,
  callTool: callTool,
  handleRequest: handleRequest,
};
