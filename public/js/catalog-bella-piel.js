/**
 * catalog-bella-piel.js — Clínica Estética Bella Piel data (DOM-19, business 2)
 *
 * The SECOND business of the catalogue-as-pure-data pattern: the
 * same support engine, tickets, rechecks and dashboard work for
 * this aesthetic clinic with no code change — only this data file
 * is swapped. Same shape as public/js/catalog.js.
 *
 * All data here is FICTIONAL demo data for the fictional business
 * "Clínica Estética Bella Piel" (Miami). Prices are demo prices,
 * the address and phone are fictional. The Support specialist
 * works FOR this clinic: it serves clients who already bought and
 * were delivered (INBOUND post-delivery support) — it does NOT
 * prospect and does NOT sell.
 *
 * Used by: browser (script tag) and Node backend (require).
 * No ES module syntax — classic script for GitHub Pages compatibility.
 */

(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory();          // Node / tests
  } else {
    root.SoporteCatalogBellaPiel = factory();   // Browser
  }
}(typeof self !== 'undefined' ? self : this, function () {

  var BUSINESS = {
    name:    'Clínica Estética Bella Piel',
    nameEs:  'Clínica Estética Bella Piel',
    address: '2200 Coral Way, Miami, FL 33145',
    phone:   '(305) 555-0168',
    city:    'Miami, FL',
    type:    'aesthetic_clinic',
  };

  var HOURS = {
    openDays:  [1, 2, 3, 4, 5, 6],
    closedDays:[0],
    openTime:  '09:00',
    closeTime: '18:00',
    label: {
      en: 'Monday – Saturday, 9:00 AM – 6:00 PM. Closed Sunday.',
      es: 'Lunes – Sábado, 9:00 AM – 6:00 PM. Cerrado domingo.',
    },
  };

  // priceUSD is the demo price shown in the console. Every
  // description labels it as a demo price.
  var SERVICES = [
    {
      id:          'paquete-5-sesiones',
      icon:        '✨',
      durationMin: 0,
      priceUSD:    299,
      name: {
        en: '5-Session Treatment Package',
        es: 'Paquete de Tratamiento de 5 Sesiones',
      },
      description: {
        en: 'Five aesthetic treatment sessions with a personalised plan, from US$299 (demo price).',
        es: 'Cinco sesiones de tratamiento estético con plan personalizado, desde US$299 (precio de demo).',
      },
    },
    {
      id:          'facial',
      icon:        '💆',
      durationMin: 60,
      priceUSD:    89,
      name: {
        en: 'Facial Treatment',
        es: 'Tratamiento Facial',
      },
      description: {
        en: 'Deep-cleansing facial treatment with hydration, from US$89 per session (demo price).',
        es: 'Tratamiento facial de limpieza profunda con hidratación, desde US$89 por sesión (precio de demo).',
      },
    },
    {
      id:          'consulta',
      icon:        '🩺',
      durationMin: 30,
      priceUSD:    49,
      name: {
        en: 'Consultation',
        es: 'Consulta',
      },
      description: {
        en: 'First consultation to assess the skin and design the treatment plan, from US$49 (demo price).',
        es: 'Primera consulta para evaluar la piel y diseñar el plan de tratamiento, desde US$49 (precio de demo).',
      },
    },
  ];

  // SLA hours by severity (clock hours, demo). The WhatsApp and
  // email channels are SIMULATED and labelled «demo» everywhere.
  var SUPPORT = {
    slaHours: { critical: 4, high: 8, medium: 24, low: 72 },
    channels: ['chat', 'whatsapp-demo', 'email-demo'],
  };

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
