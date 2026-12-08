/**
 * catalog.js — Academia Focus English data (DOM-19, business 1)
 *
 * This is the ONLY file that changes when the template is used
 * for a different business. The support engine, the tickets, the
 * rechecks and the dashboard never import business-specific data
 * from anywhere else.
 * (Second business: public/js/catalog-bella-piel.js — same shape.)
 *
 * All data here is FICTIONAL demo data for the fictional business
 * "Academia Focus English" (Miami). Prices are demo prices, the
 * address and phone are fictional. Nothing here is real-business
 * data. The Support specialist works FOR this academy: it serves
 * clients who already bought and were delivered (INBOUND
 * post-delivery support) — it does NOT prospect and does NOT sell.
 *
 * Used by: browser (script tag) and Node backend (require).
 * No ES module syntax — classic script for GitHub Pages compatibility.
 */

(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory();          // Node / tests
  } else {
    root.SoporteCatalog = factory();     // Browser
  }
}(typeof self !== 'undefined' ? self : this, function () {

  // ── Business info ────────────────────────────────────────────
  // Fictional business (demo). Address and phone are fictional.
  var BUSINESS = {
    name:    'Academia Focus English',
    nameEs:  'Academia Focus English',
    address: '1450 Brickell Avenue, Miami, FL 33131',
    phone:   '(305) 555-0142',
    city:    'Miami, FL',
    type:    'english_academy',
  };

  // ── Hours ────────────────────────────────────────────────────
  // openDays: 0=Sun,1=Mon,2=Tue,3=Wed,4=Thu,5=Fri,6=Sat
  var HOURS = {
    openDays:  [1, 2, 3, 4, 5, 6],   // Mon–Sat
    closedDays:[0],                   // Sun
    openTime:  '09:00',
    closeTime: '20:00',
    label: {
      en: 'Monday – Friday, 9:00 AM – 8:00 PM; Saturday, 9:00 AM – 2:00 PM. Closed Sunday.',
      es: 'Lunes – Viernes, 9:00 AM – 8:00 PM; sábado, 9:00 AM – 2:00 PM. Cerrado domingo.',
    },
  };

  // ── Services ─────────────────────────────────────────────────
  // priceUSD is the demo price shown in the console. Every
  // description labels it as a demo price.
  var SERVICES = [
    {
      id:          'paquete-12-semanas',
      icon:        '📚',
      durationMin: 0,
      priceUSD:    349,
      name: {
        en: '12-Week English Package',
        es: 'Paquete de Inglés de 12 Semanas',
      },
      description: {
        en: 'Twelve weeks of English classes with materials and conversation practice included, from US$349 (demo price).',
        es: 'Doce semanas de clases de inglés con materiales y práctica de conversación incluidos, desde US$349 (precio de demo).',
      },
    },
    {
      id:          'club-conversacion',
      icon:        '💬',
      durationMin: 60,
      priceUSD:    25,
      name: {
        en: 'Conversation Club',
        es: 'Club de Conversación',
      },
      description: {
        en: 'Weekly guided conversation sessions in small groups, from US$25 per session (demo price).',
        es: 'Sesiones semanales de conversación guiada en grupos pequeños, desde US$25 por sesión (precio de demo).',
      },
    },
    {
      id:          'preparacion-examen',
      icon:        '🎓',
      durationMin: 90,
      priceUSD:    199,
      name: {
        en: 'Exam Preparation',
        es: 'Preparación de Examen',
      },
      description: {
        en: 'Focused preparation for English exams, with practice tests and feedback, from US$199 (demo price).',
        es: 'Preparación enfocada para exámenes de inglés, con pruebas de práctica y retroalimentación, desde US$199 (precio de demo).',
      },
    },
  ];

  // ── Support (SLA + channels) ─────────────────────────────────
  // SLA hours by severity (clock hours, demo). The WhatsApp and
  // email channels are SIMULATED and labelled «demo» everywhere.
  var SUPPORT = {
    slaHours: { critical: 4, high: 8, medium: 24, low: 72 },
    channels: ['chat', 'whatsapp-demo', 'email-demo'],
  };

  // ── Lookups ──────────────────────────────────────────────────

  function getService(id) {
    for (var i = 0; i < SERVICES.length; i++) {
      if (SERVICES[i].id === id) return SERVICES[i];
    }
    return null;
  }

  function listServices() { return SERVICES.slice(); }

  return {
    BUSINESS: BUSINESS,
    HOURS: HOURS,
    SERVICES: SERVICES,
    SUPPORT: SUPPORT,
    getService: getService,
    listServices: listServices,
  };
}));
