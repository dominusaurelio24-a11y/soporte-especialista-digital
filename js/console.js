/**
 * console.js — Support console frontend for the Support specialist (DOM-19)
 *
 * Renders the business website services, the inbound support chat
 * widget, the tickets list, the new-ticket form, the ticket detail
 * with the flow steps (triage → diagnose → resolve → follow-up),
 * the message templates, the day-30 rechecks and the feedback to
 * Cerebro Digital — from the seed demo data (demo-data.js) and
 * the engine (soporte.js).
 *
 * This is an INBOUND support console: clients who already bought
 * and were delivered write with a problem. It is NOT outbound
 * prospection. The WhatsApp channel shown here is the SIMULATED
 * demo channel (labelled «demo» everywhere).
 *
 * Backend: when /api/health answers, chat and tickets go through
 * fetch /api/*; otherwise the local rules engine is used, so the
 * demo never breaks when the backend is not deployed yet.
 *
 * Rendering helpers are pure string builders so they can be
 * tested without a DOM; initConsole() wires them to the page
 * when a document exists. No ES module syntax — classic script
 * for GitHub Pages compatibility.
 */

(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory(
      require('./soporte.js'),
      require('./demo-data.js'),
      require('./i18n.js'),
      require('./catalog.js'),
      require('./catalog-bella-piel.js')
    );
  } else {
    root.SoporteConsole = factory(
      root.SoporteEngine,
      root.SoporteDemoData,
      root.SoporteI18n,
      root.SoporteCatalog,
      root.SoporteCatalogBellaPiel
    );
  }
}(typeof self !== 'undefined' ? self : this, function (soporte, demoData, i18n, catalog, catalogBellaPiel) {

  'use strict';

  var STORAGE_KEY = 'soporte-v1-console-demo';

  var CATALOGS = {
    'academia': catalog,
    'bella-piel': catalogBellaPiel,
  };

  // ── Helpers ──────────────────────────────────────────────────

  function escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function label(obj, lang) {
    if (!obj) return '';
    if (typeof obj === 'string') return obj;
    return obj[lang] || obj.en || '';
  }

  function statusLabel(statusId, lang) {
    return i18n.translate('status.' + statusId, lang) || statusId;
  }

  function typeLabel(typeId, lang) {
    return i18n.translate('type.' + typeId, lang) || typeId;
  }

  function severityLabel(severityId, lang) {
    return i18n.translate('severity.' + severityId, lang) || severityId;
  }

  function formatDate(value) {
    if (!value) return '';
    var d = value instanceof Date ? value : new Date(value);
    if (isNaN(d.getTime())) return String(value).slice(0, 10);
    return d.toISOString().slice(0, 10);
  }

  function formatDateTime(value) {
    if (!value) return '';
    var d = value instanceof Date ? value : new Date(value);
    if (isNaN(d.getTime())) return String(value);
    return d.toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
  }

  function severityBadgeClass(severity) {
    if (severity === 'critical') return 'severity--critical';
    if (severity === 'high') return 'severity--high';
    if (severity === 'medium') return 'severity--medium';
    return 'severity--low';
  }

  function priorityBadgeClass(priority) {
    if (priority === 'P1') return 'priority__badge--p1';
    if (priority === 'P2') return 'priority__badge--p2';
    if (priority === 'P3') return 'priority__badge--p3';
    return 'priority__badge--p4';
  }

  function catalogFor(businessId) {
    return CATALOGS[businessId] || catalog;
  }

  // ── The support flow ─────────────────────────────────────────

  var FLOW_STEPS = [
    { id: 'triage', label: { en: 'Triage', es: 'Triaje' } },
    { id: 'diagnose', label: { en: 'Diagnose', es: 'Diagnosticar' } },
    { id: 'resolve', label: { en: 'Resolve', es: 'Resolver' } },
    { id: 'followup', label: { en: 'Follow-up', es: 'Seguimiento' } },
    { id: 'recheck', label: { en: 'Day-30 recheck', es: 'Revisión día 30' } },
  ];

  var STEP_INDEX_BY_STATUS = {
    'open': 0, 'triaging': 1, 'diagnosing': 2, 'resolving': 2,
    'waiting-client': 2, 'resolved': 3, 'closed': 4,
  };

  function renderFlowSteps(ticket, lang) {
    var l = lang === 'es' ? 'es' : 'en';
    var current = STEP_INDEX_BY_STATUS[ticket.status];
    if (typeof current !== 'number') current = 0;
    var html = '<ol class="steps">';
    FLOW_STEPS.forEach(function (step, i) {
      var cls = i < current ? 'step step--done' : (i === current ? 'step step--active' : 'step');
      html += '<li class="' + cls + '"><span class="step-num">' + (i + 1) + '</span> ' +
        '<strong>' + escapeHtml(label(step.label, l)) + '</strong></li>';
    });
    html += '</ol>';
    return html;
  }

  // ── Services ─────────────────────────────────────────────────

  function renderServices(businessId, lang) {
    var l = lang === 'es' ? 'es' : 'en';
    var cat = catalogFor(businessId);
    var html = '<p class="business-meta">' + escapeHtml(cat.BUSINESS.name) + ' · ' +
      escapeHtml(cat.BUSINESS.address) + ' · ' + escapeHtml(cat.BUSINESS.phone) + ' · ' +
      escapeHtml(label(cat.HOURS.label, l)) + ' <span class="demo-tag">demo</span></p>';
    html += '<div class="cards">' + cat.listServices().map(function (s) {
      return '<article class="card"><h4>' + escapeHtml(s.icon) + ' ' +
        escapeHtml(label(s.name, l)) + '</h4><p>' +
        escapeHtml(label(s.description, l)) + '</p><p><strong>US$' + s.priceUSD +
        '</strong> · ' + escapeHtml(i18n.translate('console.demoPrice', l)) + '</p></article>';
    }).join('') + '</div>';
    return html;
  }

  // ── Tickets ──────────────────────────────────────────────────

  function renderTicketCard(ticket, lang, now) {
    var l = lang === 'es' ? 'es' : 'en';
    var breached = soporte.isSlaBreached(ticket, now);
    var flags = [];
    if (breached) flags.push(i18n.translate('console.slaBreached', l));
    if (ticket.escalated) flags.push(i18n.translate('console.escalated', l));
    return '<article class="ticket" data-id="' + escapeHtml(ticket.id) + '">' +
      '<h3>' + escapeHtml(ticket.id) + ' — ' + escapeHtml(ticket.subject) +
      ' <span class="demo-tag">demo</span></h3>' +
      '<p class="ticket-meta">' + escapeHtml(ticket.clientName) + ' · ' +
      escapeHtml(typeLabel(ticket.type, l)) + ' · ' +
      '<span class="severity ' + severityBadgeClass(ticket.severity) + '">' +
      escapeHtml(severityLabel(ticket.severity, l)) + '</span> · ' +
      '<span class="priority__badge ' + priorityBadgeClass(ticket.priority) + '">' +
      escapeHtml(ticket.priority) + '</span> · ' +
      escapeHtml(statusLabel(ticket.status, l)) + '</p>' +
      '<p class="ticket-meta">' + escapeHtml(i18n.translate('console.slaDue', l)) + ': ' +
      escapeHtml(formatDateTime(ticket.slaDue)) + ' · ' +
      escapeHtml(i18n.translate('console.channel', l)) + ': ' +
      escapeHtml(ticket.channel) + '</p>' +
      (flags.length ? '<p class="ticket-flags">' + flags.map(escapeHtml).join(' · ') + '</p>' : '') +
      '<button type="button" class="button button--secondary" data-select-ticket="' +
      escapeHtml(ticket.id) + '">' + escapeHtml(l === 'es' ? 'Ver detalle' : 'View detail') + '</button>' +
      '</article>';
  }

  function renderTickets(data, lang, now) {
    var list = data.tickets || [];
    if (!list.length) return '<p>' + escapeHtml(i18n.translate('console.noTickets', lang)) + '</p>';
    return list.map(function (t) { return renderTicketCard(t, lang, now); }).join('\n');
  }

  // ── Ticket detail ────────────────────────────────────────────

  function renderTicketDetail(ticket, lang, now) {
    if (!ticket) {
      return '<p>' + escapeHtml(i18n.translate('console.selectTicket', lang)) + '</p>';
    }
    var l = lang === 'es' ? 'es' : 'en';
    var breached = soporte.isSlaBreached(ticket, now);
    var html = renderFlowSteps(ticket, lang);
    html += '<article class="ticket ticket--detail">' +
      '<h3>' + escapeHtml(ticket.id) + ' — ' + escapeHtml(ticket.subject) + '</h3>' +
      '<dl class="ticket-fields">' +
      '<div><dt>' + escapeHtml(i18n.translate('console.client', l)) + '</dt><dd>' + escapeHtml(ticket.clientName) + '</dd></div>' +
      '<div><dt>' + escapeHtml(i18n.translate('console.type', l)) + '</dt><dd>' + escapeHtml(typeLabel(ticket.type, l)) + '</dd></div>' +
      '<div><dt>' + escapeHtml(i18n.translate('console.severity', l)) + '</dt><dd>' + escapeHtml(severityLabel(ticket.severity, l)) + '</dd></div>' +
      '<div><dt>' + escapeHtml(i18n.translate('console.priority', l)) + '</dt><dd>' + escapeHtml(ticket.priority) + '</dd></div>' +
      '<div><dt>' + escapeHtml(i18n.translate('console.urgency', l)) + '</dt><dd>' + escapeHtml(ticket.urgency) + '</dd></div>' +
      '<div><dt>' + escapeHtml(i18n.translate('console.status', l)) + '</dt><dd>' + escapeHtml(statusLabel(ticket.status, l)) + '</dd></div>' +
      '<div><dt>' + escapeHtml(i18n.translate('console.channel', l)) + '</dt><dd>' + escapeHtml(ticket.channel) + '</dd></div>' +
      '<div><dt>' + escapeHtml(i18n.translate('console.created', l)) + '</dt><dd>' + escapeHtml(formatDateTime(ticket.createdAt)) + '</dd></div>' +
      '<div><dt>' + escapeHtml(i18n.translate('console.slaDue', l)) + '</dt><dd>' + escapeHtml(formatDateTime(ticket.slaDue)) +
      (breached ? ' · <strong class="ticket-flags">' + escapeHtml(i18n.translate('console.slaBreached', l)) + '</strong>' : '') + '</dd></div>' +
      (typeof ticket.satisfaction === 'number'
        ? '<div><dt>' + escapeHtml(i18n.translate('console.satisfaction', l)) + '</dt><dd>' + ticket.satisfaction + ' / 5</dd></div>' : '') +
      '</dl>' +
      '<p>' + escapeHtml(ticket.description || '') + '</p>';
    if (ticket.diagnosis) {
      html += '<h4>' + escapeHtml(l === 'es' ? 'Diagnóstico' : 'Diagnosis') + '</h4>' +
        '<p>' + escapeHtml(label(ticket.diagnosis.cause, l)) + '</p>' +
        '<p>' + escapeHtml(l === 'es' ? 'Evidencia: ' : 'Evidence: ') +
        escapeHtml(ticket.diagnosis.evidence.map(function (e) { return e.field + ': ' + e.value; }).join('; ') || '—') + '</p>' +
        (ticket.diagnosis.gaps && ticket.diagnosis.gaps.length
          ? '<p>' + escapeHtml(l === 'es' ? 'Falta información: ' : 'Missing info: ') +
            escapeHtml(ticket.diagnosis.gaps.join(', ')) + '</p>' : '') +
        '<p>' + escapeHtml(l === 'es' ? 'Próximos pasos: ' : 'Next steps: ') +
        escapeHtml(ticket.diagnosis.nextSteps.map(function (s) { return label(s, l); }).join('; ')) + '</p>';
    }
    if (ticket.resolution) {
      html += '<h4>' + escapeHtml(i18n.translate('console.resolution', l)) + '</h4>' +
        '<p>' + escapeHtml(ticket.resolution.text || ticket.resolution.steps.join('; ')) + '</p>';
    }
    html += '<details><summary>' + escapeHtml(i18n.translate('console.history', l)) +
      ' (' + (ticket.history || []).length + ')</summary><ul>' +
      (ticket.history || []).map(function (h) {
        return '<li>' + escapeHtml((h.at || '').slice(0, 10)) + ' — ' + escapeHtml(h.event) + ': ' + escapeHtml(h.note || '') + '</li>';
      }).join('') + '</ul></details>';
    html += '</article>';

    // Flow actions.
    html += '<div class="flow-actions">' +
      '<button type="button" class="button" data-action="triage" data-ticket="' + escapeHtml(ticket.id) + '">' +
      escapeHtml(i18n.translate('console.triage', l)) + '</button> ' +
      '<button type="button" class="button button--secondary" data-action="escalate" data-ticket="' + escapeHtml(ticket.id) + '">' +
      escapeHtml(i18n.translate('console.escalate', l)) + '</button> ' +
      '<button type="button" class="button button--secondary" data-action="close" data-ticket="' + escapeHtml(ticket.id) + '">' +
      escapeHtml(i18n.translate('console.close', l)) + '</button>' +
      '</div>';

    // Diagnose form.
    html += '<form class="flow-form" data-form="diagnose" data-ticket="' + escapeHtml(ticket.id) + '">' +
      '<h4>' + escapeHtml(i18n.translate('console.diagnose', l)) + '</h4>' +
      '<label>' + escapeHtml(i18n.translate('console.whatHappened', l)) +
      '<input type="text" name="whatHappened" /></label>' +
      '<label>' + escapeHtml(i18n.translate('console.whenItStarted', l)) +
      '<input type="text" name="whenItStarted" /></label>' +
      '<label>' + escapeHtml(i18n.translate('console.stepsTried', l)) +
      '<input type="text" name="stepsTried" /></label>' +
      '<label>' + escapeHtml(i18n.translate('console.deviceOrContext', l)) +
      '<input type="text" name="deviceOrContext" /></label>' +
      '<button type="submit" class="button">' + escapeHtml(i18n.translate('console.diagnose', l)) + '</button></form>';

    // Resolve form.
    html += '<form class="flow-form" data-form="resolve" data-ticket="' + escapeHtml(ticket.id) + '">' +
      '<h4>' + escapeHtml(i18n.translate('console.resolve', l)) + '</h4>' +
      '<label>' + escapeHtml(i18n.translate('console.resolutionSteps', l)) +
      '<textarea name="steps" rows="3"></textarea></label>' +
      '<label>' + escapeHtml(i18n.translate('console.resolutionText', l)) +
      '<input type="text" name="text" /></label>' +
      '<label><input type="checkbox" name="escalated" /> ' +
      escapeHtml(i18n.translate('console.escalate', l)) + '</label>' +
      '<button type="submit" class="button">' + escapeHtml(i18n.translate('console.resolve', l)) + '</button></form>';

    // Follow-up form.
    html += '<form class="flow-form" data-form="followup" data-ticket="' + escapeHtml(ticket.id) + '">' +
      '<h4>' + escapeHtml(i18n.translate('console.followup', l)) + '</h4>' +
      '<label>' + escapeHtml(i18n.translate('console.satisfaction', l)) +
      '<select name="satisfaction"><option value="5">5</option><option value="4">4</option>' +
      '<option value="3">3</option><option value="2">2</option><option value="1">1</option></select></label>' +
      '<button type="submit" class="button">' + escapeHtml(i18n.translate('console.followup', l)) + '</button></form>';

    // Feedback form.
    html += '<form class="flow-form" data-form="feedback" data-ticket="' + escapeHtml(ticket.id) + '">' +
      '<h4>' + escapeHtml(i18n.translate('console.feedback', l)) + '</h4>' +
      '<label>' + escapeHtml(i18n.translate('console.feedbackCategory', l)) +
      '<select name="category"><option value="what-failed">' + escapeHtml(i18n.translate('feedback.what-failed', l)) + '</option>' +
      '<option value="what-to-improve">' + escapeHtml(i18n.translate('feedback.what-to-improve', l)) + '</option>' +
      '<option value="process-gap">' + escapeHtml(i18n.translate('feedback.process-gap', l)) + '</option>' +
      '<option value="other">' + escapeHtml(i18n.translate('feedback.other', l)) + '</option></select></label>' +
      '<label>' + escapeHtml(i18n.translate('console.feedbackNote', l)) +
      '<input type="text" name="note" /></label>' +
      '<button type="submit" class="button">' + escapeHtml(i18n.translate('console.feedback', l)) + '</button></form>';

    return html;
  }

  // ── Templates ────────────────────────────────────────────────

  function renderTemplates(ticket, lang) {
    var l = lang === 'es' ? 'es' : 'en';
    var ids = Object.keys(soporte.TEMPLATES);
    var html = '<ul class="templates">' + ids.map(function (id) {
      var vars = { name: ticket ? ticket.clientName : '', ticketId: ticket ? ticket.id : '' };
      var rendered = soporte.renderTemplate(id, l, vars);
      return '<li><strong>' + escapeHtml(i18n.translate('template.' + id, l) || id) + '</strong>' +
        ' <span class="demo-tag">' + escapeHtml(id) + '</span><br>' +
        escapeHtml(rendered.ok ? rendered.text : rendered.error) + '</li>';
    }).join('') + '</ul>';
    return html;
  }

  // ── Rechecks / feedback / metrics ────────────────────────────

  function renderRechecks(data, lang) {
    var l = lang === 'es' ? 'es' : 'en';
    var list = data.rechecks || [];
    if (!list.length) return '<p>' + escapeHtml(i18n.translate('console.noRechecks', l)) + '</p>';
    return '<ul class="rechecks">' + list.map(function (r) {
      var client = null;
      (data.clients || []).forEach(function (c) { if (c.id === r.clientId) client = c; });
      return '<li><strong>' + escapeHtml(r.id) + '</strong> — ' +
        escapeHtml(client ? client.name : r.clientId) + ' · ' +
        escapeHtml(i18n.translate('console.recheckDue', l)) + ' ' + escapeHtml(formatDate(r.scheduledFor)) +
        ' · ' + escapeHtml(r.status === 'done'
          ? i18n.translate('console.recheckDone', l)
          : i18n.translate('console.recheckScheduled', l)) + '</li>';
    }).join('') + '</ul>';
  }

  function renderFeedback(data, lang) {
    var l = lang === 'es' ? 'es' : 'en';
    var list = data.feedbacks || [];
    if (!list.length) return '<p>' + escapeHtml(i18n.translate('console.noFeedback', l)) + '</p>';
    return '<ul class="feedback">' + list.map(function (f) {
      return '<li><strong>' + escapeHtml(f.id) + '</strong> — ' + escapeHtml(f.ticketId) +
        ' · ' + escapeHtml(i18n.translate('feedback.' + f.category, l) || f.category) +
        '<br>' + escapeHtml(f.note) +
        '<br><span class="demo-tag">Cerebro Digital</span></li>';
    }).join('') + '</ul>';
  }

  var METRIC_KEYS = [
    ['open', 'metrics.open'],
    ['slaBreached', 'metrics.slaBreached'],
    ['resolved', 'metrics.resolved'],
    ['avgResolutionHours', 'metrics.avgResolutionHours'],
    ['satisfactionAvg', 'metrics.satisfactionAvg'],
    ['rechecksPending', 'metrics.rechecksPending'],
    ['rechecksDone', 'metrics.rechecksDone'],
    ['feedbackCount', 'metrics.feedbackCount'],
  ];

  function renderMetrics(metrics, lang) {
    var l = lang === 'es' ? 'es' : 'en';
    var html = '<dl class="metrics">';
    METRIC_KEYS.forEach(function (pair) {
      var value = metrics[pair[0]];
      var shown = (value === null || typeof value === 'undefined') ? '—' : value;
      html += '<div class="metric"><dt>' + escapeHtml(i18n.translate(pair[1], l)) +
        '</dt><dd>' + escapeHtml(shown) + '</dd></div>';
    });
    html += '</dl>';
    return html;
  }

  // ── Storage (demo) ───────────────────────────────────────────

  function loadData(seedFn) {
    try {
      if (typeof localStorage !== 'undefined') {
        var raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          var parsed = JSON.parse(raw);
          if (parsed && Array.isArray(parsed.tickets)) return parsed;
        }
      }
    } catch (e) { /* corrupted demo storage: re-seed */ }
    var data = seedFn();
    saveData(data);
    return data;
  }

  function saveData(data) {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      }
    } catch (e) { /* demo storage is best-effort */ }
  }

  function resetData(seedFn) {
    try {
      if (typeof localStorage !== 'undefined') localStorage.removeItem(STORAGE_KEY);
    } catch (e) { /* ignore */ }
    return loadData(seedFn);
  }

  // ── Backend (fetch /api/* when available) ─────────────────────

  // Deploy-time wiring (Supervisor, DOM-19): the Pages demo reads the
  // live backend URL from window.SOPORTE_BACKEND_URL (set in index.html);
  // empty by default, so local use keeps the relative /api/* paths.
  function backendBase() {
    var w = (typeof window !== 'undefined') ? window : null;
    if (w) {
      if (typeof w.SOPORTE_BACKEND_URL === 'string' && w.SOPORTE_BACKEND_URL) return w.SOPORTE_BACKEND_URL.replace(/\/$/, '');
      if (typeof w.BACKEND_URL === 'string' && w.BACKEND_URL) return w.BACKEND_URL.replace(/\/$/, '');
    }
    return '';
  }
  var backendAvailable = false;

  function checkBackend() {
    if (typeof fetch === 'undefined') return Promise.resolve(false);
    return fetch(backendBase() + '/api/health')
      .then(function (res) {
        backendAvailable = res.ok;
        return backendAvailable;
      })
      .catch(function () {
        backendAvailable = false;
        return false;
      });
  }

  function apiChat(message, lang, ticketId) {
    return fetch(backendBase() + '/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: message, lang: lang, ticketId: ticketId || null }),
    }).then(function (res) { return res.json(); });
  }

  function apiCreateTicket(payload) {
    return fetch(backendBase() + '/api/ticket', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }).then(function (res) { return res.json(); });
  }

  // ── Chat ─────────────────────────────────────────────────────

  function chatReply(ticket, message, lang) {
    if (backendAvailable) {
      return apiChat(message, lang, ticket ? ticket.id : null)
        .then(function (res) {
          return { text: res.text || '', via: res.via || 'rules', intent: res.intent || 'other' };
        })
        .catch(function () {
          return soporte.composeReply(ticket, message, lang);
        });
    }
    return Promise.resolve(soporte.composeReply(ticket, message, lang));
  }

  // ── Browser wiring ───────────────────────────────────────────

  function renderAll(doc, state) {
    var data = state.data;
    var lang = state.lang;
    var now = new Date();
    var set = function (id, html) {
      var el = doc.getElementById(id);
      if (el) el.innerHTML = html;
    };
    set('services', renderServices(state.businessId, lang));
    set('tickets', renderTickets(data, lang, now));
    var selected = null;
    (data.tickets || []).forEach(function (t) {
      if (t.id === state.selectedTicketId) selected = t;
    });
    set('ticket-detail', renderTicketDetail(selected, lang, now));
    set('templates', renderTemplates(selected, lang));
    set('rechecks', renderRechecks(data, lang));
    set('feedback', renderFeedback(data, lang));
    set('metrics', renderMetrics(data.metrics, lang));
    var toggle = doc.getElementById('lang-toggle');
    if (toggle) toggle.textContent = i18n.translate('lang.toggle', lang);
    var backendNote = doc.getElementById('chat-backend-note');
    if (backendNote) {
      backendNote.textContent = i18n.translate(
        backendAvailable ? 'chat.backend' : 'chat.local', lang);
    }
  }

  function refreshDerived(state) {
    state.data.metrics = soporte.computeSupportMetrics(
      state.data.tickets, state.data.rechecks, state.data.feedbacks, new Date());
  }

  function findTicket(data, id) {
    for (var i = 0; i < (data.tickets || []).length; i++) {
      if (data.tickets[i].id === id) return data.tickets[i];
    }
    return null;
  }

  function initConsole(doc) {
    doc = doc || (typeof document !== 'undefined' ? document : null);
    if (!doc) return null;
    var lang = i18n.init(doc);
    var state = {
      data: loadData(function () { return demoData.seedDemoData(new Date()); }),
      lang: lang,
      businessId: 'academia',
      selectedTicketId: null,
      chatLog: [],
    };

    checkBackend().then(function () { renderAll(doc, state); });
    renderAll(doc, state);

    var toggle = doc.getElementById('lang-toggle');
    if (toggle) {
      toggle.addEventListener('click', function () {
        state.lang = i18n.toggleLang(state.lang);
        i18n.saveLang(state.lang);
        i18n.applyI18n(doc, state.lang);
        renderAll(doc, state);
      });
    }

    var businessSelect = doc.getElementById('business-select');
    if (businessSelect) {
      businessSelect.addEventListener('change', function () {
        state.businessId = businessSelect.value || 'academia';
        renderAll(doc, state);
      });
    }

    var resetBtn = doc.getElementById('reset-btn');
    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        state.data = resetData(function () { return demoData.seedDemoData(new Date()); });
        state.selectedTicketId = null;
        state.chatLog = [];
        var log = doc.getElementById('chat-log');
        if (log) log.innerHTML = '';
        renderAll(doc, state);
      });
    }

    // Chat widget.
    var chatForm = doc.getElementById('chat-form');
    var chatInput = doc.getElementById('chat-input');
    var chatLog = doc.getElementById('chat-log');
    if (chatForm && chatInput && chatLog) {
      chatForm.addEventListener('submit', function (ev) {
        ev.preventDefault();
        var message = chatInput.value.trim();
        if (!message) return;
        chatInput.value = '';
        state.chatLog.push({ from: 'client', text: message });
        var ticket = state.selectedTicketId ? findTicket(state.data, state.selectedTicketId) : null;
        chatReply(ticket, message, state.lang).then(function (reply) {
          state.chatLog.push({ from: 'assistant', text: reply.text });
          var html = state.chatLog.map(function (m) {
            return '<li class="chat-' + m.from + '"><strong>' +
              escapeHtml(i18n.translate(m.from === 'client' ? 'chat.you' : 'chat.assistant', state.lang)) +
              ':</strong> ' + escapeHtml(m.text) + '</li>';
          }).join('');
          chatLog.innerHTML = html;
        });
        chatLog.innerHTML = state.chatLog.map(function (m) {
          return '<li class="chat-' + m.from + '"><strong>' +
            escapeHtml(i18n.translate(m.from === 'client' ? 'chat.you' : 'chat.assistant', state.lang)) +
            ':</strong> ' + escapeHtml(m.text) + '</li>';
        }).join('');
      });
    }

    // New-ticket form.
    var ticketForm = doc.getElementById('new-ticket-form');
    if (ticketForm) {
      ticketForm.addEventListener('submit', function (ev) {
        ev.preventDefault();
        var get = function (name) {
          var el = ticketForm.querySelector('[name="' + name + '"]');
          return el ? el.value.trim() : '';
        };
        var payload = {
          clientId: get('clientId') || 'C-1',
          clientName: get('clientName'),
          businessId: get('businessId') || state.businessId,
          channel: get('channel') || 'chat',
          subject: get('subject'),
          description: get('description'),
        };
        if (!payload.clientName || !payload.subject) return;
        var applyTicket = function (ticket) {
          state.data.tickets.push(ticket);
          state.selectedTicketId = ticket.id;
          refreshDerived(state);
          saveData(state.data);
          renderAll(doc, state);
          ticketForm.reset();
        };
        if (backendAvailable) {
          apiCreateTicket(payload).then(function (res) {
            if (res && res.ticket) applyTicket(res.ticket);
            else {
              var local = soporte.createTicket(payload, new Date());
              if (local.ok) applyTicket(local.ticket);
            }
          }).catch(function () {
            var local2 = soporte.createTicket(payload, new Date());
            if (local2.ok) applyTicket(local2.ticket);
          });
        } else {
          var local3 = soporte.createTicket(payload, new Date());
          if (local3.ok) applyTicket(local3.ticket);
        }
      });
    }

    // Ticket selection + flow action buttons (delegated).
    doc.addEventListener('click', function (ev) {
      var sel = ev.target && ev.target.closest ? ev.target.closest('[data-select-ticket]') : null;
      if (sel) {
        state.selectedTicketId = sel.getAttribute('data-select-ticket');
        renderAll(doc, state);
        return;
      }
      var btn = ev.target && ev.target.closest ? ev.target.closest('[data-action]') : null;
      if (!btn) return;
      var ticket = findTicket(state.data, btn.getAttribute('data-ticket'));
      if (!ticket) return;
      var action = btn.getAttribute('data-action');
      if (action === 'triage') {
        soporte.triageTicket(ticket);
      } else if (action === 'escalate') {
        ticket.escalated = true;
        soporte.addHistory(ticket, 'escalation', 'escalated to a human operator by the console');
      } else if (action === 'close') {
        ticket.status = 'closed';
        soporte.addHistory(ticket, 'closed', 'closed by the operator');
      }
      refreshDerived(state);
      saveData(state.data);
      renderAll(doc, state);
    });

    // Flow forms (diagnose / resolve / follow-up / feedback), delegated.
    doc.addEventListener('submit', function (ev) {
      var form = ev.target && ev.target.closest ? ev.target.closest('[data-form]') : null;
      if (!form) return;
      ev.preventDefault();
      var ticket = findTicket(state.data, form.getAttribute('data-ticket'));
      if (!ticket) return;
      var kind = form.getAttribute('data-form');
      var val = function (name) {
        var el = form.querySelector('[name="' + name + '"]');
        return el ? el.value : '';
      };
      if (kind === 'diagnose') {
        soporte.diagnoseTicket(ticket, {
          whatHappened: val('whatHappened'),
          whenItStarted: val('whenItStarted'),
          stepsTried: val('stepsTried'),
          deviceOrContext: val('deviceOrContext'),
        });
      } else if (kind === 'resolve') {
        var steps = val('steps').split('\n').map(function (s) { return s.trim(); })
          .filter(function (s) { return s; });
        var esc = form.querySelector('[name="escalated"]');
        soporte.resolveTicket(ticket, {
          steps: steps,
          escalated: esc ? esc.checked : false,
          text: val('text'),
        });
      } else if (kind === 'followup') {
        soporte.followUpTicket(ticket, Number(val('satisfaction')) || 5);
      } else if (kind === 'feedback') {
        var fb = soporte.recordFeedback(ticket, val('category'), val('note'));
        if (fb.feedback) state.data.feedbacks.push(fb.feedback);
      }
      refreshDerived(state);
      saveData(state.data);
      renderAll(doc, state);
    });

    return state;
  }

  return {
    STORAGE_KEY: STORAGE_KEY,
    CATALOGS: CATALOGS,
    FLOW_STEPS: FLOW_STEPS,
    escapeHtml: escapeHtml,
    label: label,
    statusLabel: statusLabel,
    typeLabel: typeLabel,
    severityLabel: severityLabel,
    formatDate: formatDate,
    formatDateTime: formatDateTime,
    severityBadgeClass: severityBadgeClass,
    priorityBadgeClass: priorityBadgeClass,
    renderFlowSteps: renderFlowSteps,
    renderServices: renderServices,
    renderTicketCard: renderTicketCard,
    renderTickets: renderTickets,
    renderTicketDetail: renderTicketDetail,
    renderTemplates: renderTemplates,
    renderRechecks: renderRechecks,
    renderFeedback: renderFeedback,
    renderMetrics: renderMetrics,
    loadData: loadData,
    saveData: saveData,
    resetData: resetData,
    checkBackend: checkBackend,
    chatReply: chatReply,
    renderAll: renderAll,
    initConsole: initConsole,
  };
}));
