/**
 * dashboard.js — Operator panel logic for the Support specialist (DOM-19)
 *
 * Renders the seed demo data (public/js/demo-data.js) as the
 * operator panel: open tickets (with SLA breach flags), the
 * support metrics, resolutions, day-30 rechecks and feedback to
 * Cerebro Digital.
 *
 * State lives in localStorage (demo): the seed is stored once
 * and operator actions update it. Pure helpers
 * (priorityBadgeClass, formatSlaDate, buildDashboardModel) are
 * DOM-free. DOM rendering runs only when `document` exists.
 *
 * No ES module syntax — classic script for GitHub Pages compatibility.
 */

(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory(
      require('./soporte.js'),
      require('./demo-data.js'),
      require('./console.js'),
      require('./i18n.js')
    );
  } else {
    root.SoporteDashboard = factory(
      root.SoporteEngine,
      root.SoporteDemoData,
      root.SoporteConsole,
      root.SoporteI18n
    );
  }
}(typeof self !== 'undefined' ? self : this, function (soporte, demoData, consoleLib, i18n) {

  'use strict';

  var STORAGE_KEY = 'soporte-v1-dashboard-demo';

  // ── Pure helpers ─────────────────────────────────────────────

  function priorityBadgeClass(priority) {
    if (priority === 'P1') return 'priority__badge--p1';
    if (priority === 'P2') return 'priority__badge--p2';
    if (priority === 'P3') return 'priority__badge--p3';
    return 'priority__badge--p4';
  }

  function formatSlaDate(slaDue, lang) {
    var d = slaDue instanceof Date ? slaDue : new Date(slaDue);
    if (isNaN(d.getTime())) return '';
    var locale = lang === 'es' ? 'es-ES' : 'en-US';
    return d.toLocaleDateString(locale, {
      weekday: 'short', day: 'numeric', month: 'short',
    }) + ' ' + d.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
  }

  // Build the view model the panel renders: open tickets first
  // (P1 → P4, SLA-breached first inside each priority), then
  // resolutions, rechecks, feedback and the metrics.
  function buildDashboardModel(data, now) {
    var at = now ? new Date(now) : new Date();
    var tickets = data.tickets || [];
    var order = { P1: 0, P2: 1, P3: 2, P4: 3 };
    var open = demoData.openTickets(data).slice().sort(function (a, b) {
      var breachedA = soporte.isSlaBreached(a, at) ? 0 : 1;
      var breachedB = soporte.isSlaBreached(b, at) ? 0 : 1;
      if (breachedA !== breachedB) return breachedA - breachedB;
      var oa = order[a.priority];
      var ob = order[b.priority];
      return (oa === undefined ? 9 : oa) - (ob === undefined ? 9 : ob);
    });
    var resolved = tickets.filter(function (t) {
      return t.status === 'resolved' || t.status === 'closed';
    });
    return {
      openTickets: open,
      resolvedTickets: resolved,
      breachedTickets: demoData.breachedTickets(data, at),
      rechecks: data.rechecks || [],
      pendingRechecks: demoData.pendingRechecks(data),
      feedbacks: data.feedbacks || [],
      metrics: data.metrics || soporte.computeSupportMetrics(tickets, data.rechecks, data.feedbacks, at),
    };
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

  // ── DOM rendering ────────────────────────────────────────────

  function escapeHtml(text) {
    return String(text == null ? '' : text)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function renderDashboard(container, data, lang, now) {
    if (typeof document === 'undefined' || !container) return null;
    var model = buildDashboardModel(data, now);
    var l = lang || 'en';
    var at = now ? new Date(now) : new Date();

    var openHTML = model.openTickets.length === 0
      ? '<p class="empty">' + (l === 'es' ? 'Sin tickets abiertos.' : 'No open tickets.') + '</p>'
      : model.openTickets.map(function (t) {
          var breached = soporte.isSlaBreached(t, at);
          return '<article class="card"><h4>' + escapeHtml(t.id) + ' — ' + escapeHtml(t.subject) +
            ' <span class="priority__badge ' + priorityBadgeClass(t.priority) + '">' +
            escapeHtml(t.priority) + '</span></h4><p>' +
            escapeHtml(t.clientName) + ' · ' + escapeHtml(consoleLib.typeLabel(t.type, l)) +
            ' · ' + escapeHtml(consoleLib.severityLabel(t.severity, l)) + ' · ' +
            escapeHtml(consoleLib.statusLabel(t.status, l)) + '</p><p>' +
            (l === 'es' ? 'SLA vence: ' : 'SLA due: ') + formatSlaDate(t.slaDue, l) +
            (breached ? ' · <strong class="ticket-flags">' +
              escapeHtml(i18n.translate('console.slaBreached', l)) + '</strong>' : '') +
            (t.escalated ? ' · ' + escapeHtml(i18n.translate('console.escalated', l)) : '') +
            '</p></article>';
        }).join('');

    var resolvedHTML = model.resolvedTickets.length === 0
      ? '<p class="empty">' + (l === 'es' ? 'Sin resoluciones todavía.' : 'No resolutions yet.') + '</p>'
      : '<ul class="message-log">' + model.resolvedTickets.map(function (t) {
          return '<li><strong>' + escapeHtml(t.id) + '</strong> — ' + escapeHtml(t.subject) +
            ' · ' + escapeHtml(consoleLib.statusLabel(t.status, l)) +
            (typeof t.satisfaction === 'number'
              ? ' · ' + escapeHtml(i18n.translate('console.satisfaction', l)) + ' ' + t.satisfaction + '/5' : '') +
            (t.resolution && t.resolution.text ? '<br>' + escapeHtml(t.resolution.text) : '') + '</li>';
        }).join('') + '</ul>';

    var rechecksHTML = model.rechecks.length === 0
      ? '<p class="empty">' + (l === 'es' ? 'Sin revisiones.' : 'No rechecks.') + '</p>'
      : '<ul class="message-log">' + model.rechecks.map(function (r) {
          var client = null;
          (data.clients || []).forEach(function (c) { if (c.id === r.clientId) client = c; });
          return '<li><strong>' + escapeHtml(r.id) + '</strong> — ' +
            escapeHtml(client ? client.name : r.clientId) + ' · ' +
            (l === 'es' ? 'Vence: ' : 'Due: ') + consoleLib.formatDate(r.scheduledFor) +
            ' · ' + escapeHtml(r.status === 'done'
              ? i18n.translate('console.recheckDone', l)
              : i18n.translate('console.recheckScheduled', l)) + '</li>';
        }).join('') + '</ul>';

    var feedbackHTML = model.feedbacks.length === 0
      ? '<p class="empty">' + (l === 'es' ? 'Sin retroalimentación.' : 'No feedback.') + '</p>'
      : '<ul class="message-log">' + model.feedbacks.map(function (f) {
          return '<li><strong>' + escapeHtml(f.id) + '</strong> — ' + escapeHtml(f.ticketId) +
            ' · ' + escapeHtml(i18n.translate('feedback.' + f.category, l) || f.category) +
            '<br>' + escapeHtml(f.note) + '</li>';
        }).join('') + '</ul>';

    container.innerHTML =
      '<section aria-labelledby="open-title"><h3 id="open-title">' +
      escapeHtml(i18n.translate('dashboard.openTickets', l)) + ' (' + model.openTickets.length + ')</h3>' +
      '<div class="dashboard__grid">' + openHTML + '</div></section>' +
      '<section aria-labelledby="metrics-title"><h3 id="metrics-title">' +
      escapeHtml(i18n.translate('sections.metrics', l)) + '</h3>' +
      consoleLib.renderMetrics(model.metrics, l) + '</section>' +
      '<section aria-labelledby="resolutions-title"><h3 id="resolutions-title">' +
      escapeHtml(i18n.translate('dashboard.resolutions', l)) + '</h3>' + resolvedHTML + '</section>' +
      '<section aria-labelledby="rechecks-title"><h3 id="rechecks-title">' +
      escapeHtml(i18n.translate('dashboard.rechecks', l)) + '</h3>' + rechecksHTML + '</section>' +
      '<section aria-labelledby="feedback-title"><h3 id="feedback-title">' +
      escapeHtml(i18n.translate('dashboard.feedback', l)) + '</h3>' + feedbackHTML + '</section>';

    return model;
  }

  return {
    STORAGE_KEY: STORAGE_KEY,
    priorityBadgeClass: priorityBadgeClass,
    formatSlaDate: formatSlaDate,
    buildDashboardModel: buildDashboardModel,
    loadData: loadData,
    saveData: saveData,
    resetData: resetData,
    renderDashboard: renderDashboard,
  };
}));
