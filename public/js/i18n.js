/**
 * i18n.js — EN/ES dictionary + toggle for the Support specialist (DOM-19)
 *
 * The whole interface is bilingual: EN is the default, ES is one
 * click away. This module covers the static interface strings of
 * index.html (business website + chat widget + support console)
 * and dashboard.html (operator panel). Dynamic content (ticket
 * subjects, types, severities, statuses) is rendered by
 * console.js / dashboard.js from soporte.js in the active
 * language.
 *
 * Usage (browser):
 *   SoporteI18n.init();                  // detect + apply saved/detected lang
 *   SoporteI18n.t('nav.console', 'es');  // translate one key
 *   SoporteI18n.setLang('es');           // persist + apply
 *   SoporteI18n.getLang();               // current lang
 *
 * Elements use data-i18n="key" (textContent), data-i18n-placeholder
 * (placeholder attribute) and data-i18n-aria-label (aria-label).
 *
 * Pure core (translate, toggle) is DOM-free. No ES module syntax
 * — classic script for GitHub Pages compatibility.
 */

(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory();          // Node / tests
  } else {
    root.SoporteI18n = factory();        // Browser
  }
}(typeof self !== 'undefined' ? self : this, function () {

  'use strict';

  var STORAGE_KEY = 'soporte-v1-lang';
  var DEFAULT_LANG = 'en';
  var currentLang = DEFAULT_LANG;

  // ── Dictionary ───────────────────────────────────────────────
  // Every key exists in EN and ES. Values are interface labels
  // only — no prices, hours or business facts live here (those
  // come from catalog.js, never invented).

  var STRINGS = {
    'nav.console':    { en: 'Support console', es: 'Consola de soporte' },
    'nav.tickets':    { en: 'Tickets', es: 'Tickets' },
    'nav.chat':       { en: 'Chat', es: 'Chat' },
    'nav.services':   { en: 'Services', es: 'Servicios' },
    'nav.dashboard':  { en: 'Operator panel', es: 'Panel del operador' },
    'hero.title':     { en: 'Post-delivery support for clients who already bought',
                        es: 'Soporte post-entrega para clientes que ya compraron' },
    'hero.subtitle':  { en: 'You bought, we delivered — and if anything goes wrong afterwards, the Support specialist listens, triages, diagnoses, resolves, follows up and checks back on day 30.',
                        es: 'Compraste, entregamos — y si algo falla después, el Especialista de Soporte escucha, clasifica, diagnostica, resuelve, hace seguimiento y vuelve a revisar el día 30.' },
    'hero.demoNote':  { en: 'Demo — fictional businesses and clients, demo prices, simulated WhatsApp, no real client is contacted.',
                        es: 'Demo — negocios y clientes ficticios, precios de demo, WhatsApp simulado, ningún cliente real es contactado.' },
    'sections.services': { en: 'Services (delivered)', es: 'Servicios (entregados)' },
    'sections.chat':  { en: 'Support chat', es: 'Chat de soporte' },
    'sections.flow':  { en: 'The support flow', es: 'El flujo de soporte' },
    'sections.tickets': { en: 'Tickets', es: 'Tickets' },
    'sections.newTicket': { en: 'Open a new ticket', es: 'Abrir un nuevo ticket' },
    'sections.detail': { en: 'Ticket detail', es: 'Detalle del ticket' },
    'sections.templates': { en: 'Message templates', es: 'Plantillas de mensajes' },
    'sections.rechecks': { en: 'Day-30 rechecks', es: 'Revisiones del día 30' },
    'sections.metrics': { en: 'Metrics', es: 'Métricas' },
    'sections.feedback': { en: 'Feedback to Cerebro Digital', es: 'Retroalimentación a Cerebro Digital' },
    'sections.business': { en: 'Business', es: 'Negocio' },
    'footer.text':    { en: 'Academia Focus English and Clínica Estética Bella Piel are fictional businesses created for this demo. Fictional addresses and phones. The Support specialist serves clients who already bought and were delivered.',
                        es: 'Academia Focus English y Clínica Estética Bella Piel son negocios ficticios creados para esta demo. Direcciones y teléfonos ficticios. El Especialista de Soporte atiende a clientes que ya compraron y recibieron su entrega.' },
    'chat.placeholder': { en: 'Write your problem or question…', es: 'Escribe tu problema o pregunta…' },
    'chat.send':      { en: 'Send', es: 'Enviar' },
    'chat.hint':      { en: 'Inbound support chat: describe a problem with a delivery you already received. The simulated WhatsApp channel is labelled demo.',
                        es: 'Chat de soporte entrante: describe un problema con una entrega que ya recibiste. El canal de WhatsApp simulado está etiquetado como demo.' },
    'chat.you':       { en: 'You', es: 'Tú' },
    'chat.assistant': { en: 'Support assistant', es: 'Asistente de soporte' },
    'chat.backend':   { en: 'Connected to the live backend', es: 'Conectado al backend en vivo' },
    'chat.local':     { en: 'Local rules engine (no backend)', es: 'Motor de reglas local (sin backend)' },
    'console.reset':  { en: 'Reset demo data', es: 'Restablecer datos demo' },
    'console.openTicket': { en: 'Open ticket', es: 'Abrir ticket' },
    'console.triage': { en: 'Run triage', es: 'Hacer triaje' },
    'console.diagnose': { en: 'Diagnose', es: 'Diagnosticar' },
    'console.resolve': { en: 'Resolve', es: 'Resolver' },
    'console.followup': { en: 'Follow up', es: 'Hacer seguimiento' },
    'console.recheck': { en: 'Schedule recheck', es: 'Programar revisión' },
    'console.feedback': { en: 'Send feedback', es: 'Enviar retroalimentación' },
    'console.close':  { en: 'Close ticket', es: 'Cerrar ticket' },
    'console.escalate': { en: 'Escalate to a human', es: 'Escalar a un humano' },
    'console.selectTicket': { en: 'Select a ticket to see its detail and run the flow.', es: 'Selecciona un ticket para ver su detalle y ejecutar el flujo.' },
    'console.noTickets': { en: 'No tickets yet.', es: 'Aún no hay tickets.' },
    'console.noRechecks': { en: 'No rechecks scheduled.', es: 'No hay revisiones programadas.' },
    'console.noFeedback': { en: 'No feedback sent yet.', es: 'Aún no se ha enviado retroalimentación.' },
    'console.slaBreached': { en: 'SLA breached', es: 'SLA vencido' },
    'console.slaDue': { en: 'SLA due', es: 'SLA vence' },
    'console.escalated': { en: 'Escalated', es: 'Escalado' },
    'console.satisfaction': { en: 'Satisfaction', es: 'Satisfacción' },
    'console.channel': { en: 'Channel', es: 'Canal' },
    'console.client': { en: 'Client', es: 'Cliente' },
    'console.subject': { en: 'Subject', es: 'Asunto' },
    'console.description': { en: 'Description', es: 'Descripción' },
    'console.type':   { en: 'Type', es: 'Tipo' },
    'console.severity': { en: 'Severity', es: 'Severidad' },
    'console.priority': { en: 'Priority', es: 'Prioridad' },
    'console.status': { en: 'Status', es: 'Estado' },
    'console.urgency': { en: 'Urgency', es: 'Urgencia' },
    'console.created': { en: 'Created', es: 'Creado' },
    'console.history': { en: 'History', es: 'Historial' },
    'console.resolution': { en: 'Resolution', es: 'Resolución' },
    'console.resolutionText': { en: 'Resolution text', es: 'Texto de resolución' },
    'console.resolutionSteps': { en: 'Resolution steps (one per line)', es: 'Pasos de resolución (uno por línea)' },
    'console.whatHappened': { en: 'What happened', es: 'Qué pasó' },
    'console.whenItStarted': { en: 'When it started', es: 'Cuándo empezó' },
    'console.stepsTried': { en: 'Steps already tried', es: 'Pasos ya intentados' },
    'console.deviceOrContext': { en: 'Device or context', es: 'Dispositivo o contexto' },
    'console.feedbackNote': { en: 'Feedback note', es: 'Nota de retroalimentación' },
    'console.feedbackCategory': { en: 'Category', es: 'Categoría' },
    'console.templatePreview': { en: 'Preview', es: 'Vista previa' },
    'console.recheckDue': { en: 'Due', es: 'Vence' },
    'console.recheckDone': { en: 'Done', es: 'Hecha' },
    'console.recheckScheduled': { en: 'Scheduled', es: 'Programada' },
    'console.delivered': { en: 'Delivered', es: 'Entregado' },
    'console.demoPrice': { en: 'demo price', es: 'precio de demo' },
    'console.hours':  { en: 'Hours', es: 'Horario' },
    'console.phone':  { en: 'Phone', es: 'Teléfono' },
    'console.address': { en: 'Address', es: 'Dirección' },
    'dashboard.title': { en: 'Today: open tickets, SLAs, resolutions, rechecks and feedback',
                         es: 'Hoy: tickets abiertos, SLAs, resoluciones, revisiones y retroalimentación' },
    'dashboard.demoNote': { en: 'Demo — fictional data for today; the WhatsApp channel is simulated, no real WhatsApp.',
                            es: 'Demo — datos ficticios de hoy; el canal de WhatsApp es simulado, sin WhatsApp real.' },
    'dashboard.reset': { en: 'Reset demo data', es: 'Restablecer datos demo' },
    'dashboard.openTickets': { en: 'Open tickets', es: 'Tickets abiertos' },
    'dashboard.resolutions': { en: 'Resolutions', es: 'Resoluciones' },
    'dashboard.rechecks': { en: 'Rechecks', es: 'Revisiones' },
    'dashboard.feedback': { en: 'Feedback', es: 'Retroalimentación' },
    'lang.toggle':    { en: 'Español', es: 'English' },
    'metrics.open':   { en: 'Open', es: 'Abiertos' },
    'metrics.slaBreached': { en: 'SLA breached', es: 'SLA vencidos' },
    'metrics.resolved': { en: 'Resolved', es: 'Resueltos' },
    'metrics.avgResolutionHours': { en: 'Avg. resolution (hours)', es: 'Resolución media (horas)' },
    'metrics.satisfactionAvg': { en: 'Avg. satisfaction (1–5)', es: 'Satisfacción media (1–5)' },
    'metrics.rechecksPending': { en: 'Rechecks pending', es: 'Revisiones pendientes' },
    'metrics.rechecksDone': { en: 'Rechecks done', es: 'Revisiones hechas' },
    'metrics.feedbackCount': { en: 'Feedback sent', es: 'Retroalimentación enviada' },
    'status.open':    { en: 'Open', es: 'Abierto' },
    'status.triaging': { en: 'Triaging', es: 'En triaje' },
    'status.diagnosing': { en: 'Diagnosing', es: 'En diagnóstico' },
    'status.resolving': { en: 'Resolving', es: 'En resolución' },
    'status.waiting-client': { en: 'Waiting on client', es: 'Esperando al cliente' },
    'status.resolved': { en: 'Resolved', es: 'Resuelto' },
    'status.closed':  { en: 'Closed', es: 'Cerrado' },
    'type.technical': { en: 'Technical', es: 'Técnico' },
    'type.billing':   { en: 'Billing', es: 'Facturación' },
    'type.schedule':  { en: 'Schedule', es: 'Horario' },
    'type.content':   { en: 'Content', es: 'Contenido' },
    'type.access':    { en: 'Access', es: 'Acceso' },
    'type.other':     { en: 'Other', es: 'Otro' },
    'severity.low':   { en: 'Low', es: 'Baja' },
    'severity.medium': { en: 'Medium', es: 'Media' },
    'severity.high':  { en: 'High', es: 'Alta' },
    'severity.critical': { en: 'Critical', es: 'Crítica' },
    'template.acknowledgement': { en: 'Acknowledgement', es: 'Acuse de recibo' },
    'template.diagnosis-request': { en: 'Diagnosis request', es: 'Solicitud de diagnóstico' },
    'template.resolution': { en: 'Resolution', es: 'Resolución' },
    'template.follow-up': { en: 'Follow-up', es: 'Seguimiento' },
    'template.recheck': { en: 'Day-30 recheck', es: 'Revisión del día 30' },
    'feedback.what-failed': { en: 'What failed', es: 'Qué falló' },
    'feedback.what-to-improve': { en: 'What to improve', es: 'Qué mejorar' },
    'feedback.process-gap': { en: 'Process gap', es: 'Vacío de proceso' },
    'feedback.other': { en: 'Other', es: 'Otro' },
    'flow.triage':    { en: 'Triage', es: 'Triaje' },
    'flow.diagnose':  { en: 'Diagnose', es: 'Diagnosticar' },
    'flow.resolve':   { en: 'Resolve', es: 'Resolver' },
    'flow.followup':  { en: 'Follow-up', es: 'Seguimiento' },
    'flow.recheck':   { en: 'Day-30 recheck', es: 'Revisión día 30' },
  };

  // ── Core (DOM-free) ──────────────────────────────────────────

  function normalizeLang(lang) {
    return lang === 'es' ? 'es' : 'en';
  }

  function translate(key, lang) {
    var entry = STRINGS[key];
    if (!entry) return '';
    return entry[normalizeLang(lang)] || entry.en || '';
  }

  // t(key, lang) — the brief's required signature.
  function t(key, lang) {
    return translate(key, lang === undefined ? currentLang : lang);
  }

  function getLang() {
    return currentLang;
  }

  function setLang(lang, doc) {
    currentLang = normalizeLang(lang);
    saveLang(currentLang);
    if (doc) applyI18n(doc, currentLang);
    return currentLang;
  }

  function toggleLang(lang) {
    return normalizeLang(lang) === 'es' ? 'en' : 'es';
  }

  function detectLang(navigatorLang) {
    var nav = (navigatorLang || '').toLowerCase();
    return nav.indexOf('es') === 0 ? 'es' : 'en';
  }

  function getSavedLang(storage) {
    try {
      var store = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
      if (!store) return null;
      var saved = store.getItem(STORAGE_KEY);
      return saved === 'es' || saved === 'en' ? saved : null;
    } catch (e) { return null; }
  }

  function saveLang(lang, storage) {
    try {
      var store = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
      if (store) store.setItem(STORAGE_KEY, normalizeLang(lang));
    } catch (e) { /* demo storage is best-effort */ }
  }

  // ── DOM ──────────────────────────────────────────────────────

  function applyI18n(root, lang) {
    if (typeof document === 'undefined' || !root || !root.querySelectorAll) return 0;
    var l = normalizeLang(lang);
    var updated = 0;
    var els = root.querySelectorAll('[data-i18n]');
    for (var i = 0; i < els.length; i++) {
      var key = els[i].getAttribute('data-i18n');
      var text = translate(key, l);
      if (text) { els[i].textContent = text; updated++; }
    }
    var ph = root.querySelectorAll('[data-i18n-placeholder]');
    for (var j = 0; j < ph.length; j++) {
      var ptext = translate(ph[j].getAttribute('data-i18n-placeholder'), l);
      if (ptext) { ph[j].setAttribute('placeholder', ptext); updated++; }
    }
    var al = root.querySelectorAll('[data-i18n-aria-label]');
    for (var k = 0; k < al.length; k++) {
      var atext = translate(al[k].getAttribute('data-i18n-aria-label'), l);
      if (atext) { al[k].setAttribute('aria-label', atext); updated++; }
    }
    if (root === document || (root && root.documentElement)) {
      var html = root.documentElement || (typeof document !== 'undefined' ? document.documentElement : null);
      if (html) html.setAttribute('lang', l);
    }
    return updated;
  }

  function init(root) {
    var doc = root || (typeof document !== 'undefined' ? document : null);
    if (!doc) return DEFAULT_LANG;
    var navLang = (typeof navigator !== 'undefined' && navigator.language) ? navigator.language : '';
    currentLang = getSavedLang() || detectLang(navLang);
    applyI18n(doc, currentLang);
    return currentLang;
  }

  return {
    STORAGE_KEY: STORAGE_KEY,
    DEFAULT_LANG: DEFAULT_LANG,
    STRINGS: STRINGS,
    normalizeLang: normalizeLang,
    translate: translate,
    t: t,
    getLang: getLang,
    setLang: setLang,
    toggleLang: toggleLang,
    detectLang: detectLang,
    getSavedLang: getSavedLang,
    saveLang: saveLang,
    applyI18n: applyI18n,
    init: init,
  };
}));
