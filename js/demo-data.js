/**
 * demo-data.js — Seed demo data for the Support specialist (DOM-19)
 *
 * Builds the support console's starting state: 5 fictional
 * clients (delivered by the Entrega specialist), 6 tickets across
 * the flow (open, diagnosing/escalated, resolving, resolved with
 * satisfaction 5, closed), 3 day-30 rechecks (2 scheduled, 1
 * done) and 2 feedback entries for Cerebro Digital.
 *
 * Every number is computed with the real engine (soporte.js)
 * from the tickets' own data — never hard-coded — so the seed
 * cannot drift from the rules. All clients, people, phones,
 * websites and numbers are FICTIONAL demo data for the fictional
 * businesses Academia Focus English and Clínica Estética Bella
 * Piel; the WhatsApp channel is SIMULATED and labelled «demo»
 * everywhere.
 *
 * UMD like the other public/js modules: in the browser it reads
 * the globals SoporteCatalog / SoporteCatalogBellaPiel /
 * SoporteEngine; in Node it requires them.
 * seedDemoData(now) takes an explicit `now` so tests are
 * deterministic.
 */

(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory(
      require('./catalog.js'),
      require('./catalog-bella-piel.js'),
      require('./soporte.js')
    );
  } else {
    root.SoporteDemoData = factory(
      root.SoporteCatalog,
      root.SoporteCatalogBellaPiel,
      root.SoporteEngine
    );
  }
}(typeof self !== 'undefined' ? self : this, function (catalog, catalogBellaPiel, soporte) {

  'use strict';

  // ── Clients (delivered) ──────────────────────────────────────
  // Fictional clients. Phones are (305) 555-xxxx, webs are
  // *.example.com — nothing real.

  var CLIENTS = [
    { id: 'C-1', name: 'María González', businessId: 'academia', serviceId: 'paquete-12-semanas', deliveredAt: '2026-11-15T14:00:00Z', phone: '(305) 555-0101', email: 'maria-gonzalez@example.com' },
    { id: 'C-2', name: 'James Carter', businessId: 'academia', serviceId: 'paquete-12-semanas', deliveredAt: '2026-11-18T14:00:00Z', phone: '(305) 555-0102', email: 'james-carter@example.com' },
    { id: 'C-3', name: 'Lucía Fernández', businessId: 'bella-piel', serviceId: 'paquete-5-sesiones', deliveredAt: '2026-11-20T14:00:00Z', phone: '(305) 555-0103', email: 'lucia-fernandez@example.com' },
    { id: 'C-4', name: 'Ana Ruiz', businessId: 'bella-piel', serviceId: 'paquete-5-sesiones', deliveredAt: '2026-11-22T14:00:00Z', phone: '(305) 555-0104', email: 'ana-ruiz@example.com' },
    { id: 'C-5', name: 'Carlos Méndez', businessId: 'academia', serviceId: 'paquete-12-semanas', deliveredAt: '2026-10-28T14:00:00Z', phone: '(305) 555-0105', email: 'carlos-mendez@example.com' },
  ];

  function clientById(id) {
    for (var i = 0; i < CLIENTS.length; i++) {
      if (CLIENTS[i].id === id) return CLIENTS[i];
    }
    return null;
  }

  function buildTicket(data, now) {
    var res = soporte.createTicket(data, now);
    if (!res.ok) throw new Error('seed ticket invalid: ' + res.error);
    return res.ticket;
  }

  // ── Seed ─────────────────────────────────────────────────────

  function seedDemoData(now) {
    var base = now ? new Date(now.getTime()) : new Date();
    // Deterministic IDs (R-2001…, F-3001…) whatever ran before.
    soporte.resetCounters();
    var tickets = [];

    // T-1001. María — cannot log in to the platform (technical, high, open).
    var t1 = buildTicket({
      id: 'T-1001', clientId: 'C-1', clientName: 'María González', businessId: 'academia',
      channel: 'chat', subject: 'No puedo entrar a la plataforma',
      description: 'Desde ayer no puedo entrar a la plataforma de la academia: pongo mi correo y contraseña y me da error.',
      createdAt: '2026-12-07T12:00:00Z',
    }, base);
    tickets.push(t1);

    // T-1002. Lucía — skin reaction after the session (technical, critical, diagnosing, escalated).
    var t2 = buildTicket({
      id: 'T-1002', clientId: 'C-3', clientName: 'Lucía Fernández', businessId: 'bella-piel',
      channel: 'whatsapp-demo', subject: 'Reacción en la piel tras la sesión',
      description: 'Después de la sesión de ayer tengo una reacción en la piel, con irritación y dolor. Necesito ayuda urgente.',
      createdAt: '2026-12-07T10:30:00Z',
    }, base);
    soporte.triageTicket(t2);
    soporte.diagnoseTicket(t2, {
      whatHappened: 'Reacción en la piel con irritación y dolor tras la sesión',
      whenItStarted: 'Ayer por la tarde, después de la sesión',
      stepsTried: 'Se puso crema hidratante, sin mejora',
      deviceOrContext: 'Sesión en la clínica, ayer',
    });
    t2.escalated = true;
    soporte.addHistory(t2, 'escalation', 'escalated to a human operator — possible post-treatment reaction');
    tickets.push(t2);

    // T-1003. James — wants to change his class schedule (schedule, medium, open).
    var t3 = buildTicket({
      id: 'T-1003', clientId: 'C-2', clientName: 'James Carter', businessId: 'academia',
      channel: 'chat', subject: 'Quiero cambiar mi horario de clases',
      description: 'I want to change my class schedule to the evenings. My current morning slot no longer works for me.',
      createdAt: '2026-12-07T08:15:00Z',
    }, base);
    tickets.push(t3);

    // T-1004. Ana — charged twice for the session (billing, high, resolving).
    var t4 = buildTicket({
      id: 'T-1004', clientId: 'C-4', clientName: 'Ana Ruiz', businessId: 'bella-piel',
      channel: 'email-demo', subject: 'Me cobraron dos veces la sesión',
      description: 'Me cobraron dos veces la sesión del viernes en la tarjeta. Solo debería ser un cobro.',
      createdAt: '2026-12-06T16:40:00Z',
    }, base);
    soporte.triageTicket(t4);
    soporte.diagnoseTicket(t4, {
      whatHappened: 'Doble cobro de la sesión del viernes en la tarjeta',
      whenItStarted: 'El viernes, al revisar el extracto',
      stepsTried: '',
      deviceOrContext: 'Tarjeta de la clienta, pago en la clínica',
    });
    t4.status = 'resolving';
    soporte.addHistory(t4, 'resolving', 'verifying the charge in the payment record');
    tickets.push(t4);

    // T-1005. María — lesson 4 audio cannot be heard (content, low, resolved, satisfaction 5).
    var t5 = buildTicket({
      id: 'T-1005', clientId: 'C-1', clientName: 'María González', businessId: 'academia',
      channel: 'chat', subject: 'El audio de la lección 4 no se escucha',
      description: 'El audio de la lección 4 no se escucha. El video se ve bien, pero no hay sonido.',
      createdAt: '2026-12-05T11:00:00Z',
    }, base);
    soporte.triageTicket(t5);
    soporte.diagnoseTicket(t5, {
      whatHappened: 'El audio de la lección 4 no se escucha',
      whenItStarted: 'Hoy al abrir la lección 4',
      stepsTried: 'Probó con auriculares y sin ellos',
      deviceOrContext: 'Portátil, navegador',
    });
    var res5 = soporte.resolveTicket(t5, {
      steps: ['Checked the lesson 4 file', 'Re-uploaded the audio track', 'Asked the client to retry the lesson'],
      escalated: false,
      text: 'the lesson 4 audio file was re-uploaded and it plays correctly now',
    });
    if (!res5.ticket) throw new Error('seed resolve failed for T-1005');
    t5.resolvedAt = '2026-12-05T15:30:00Z';
    soporte.followUpTicket(t5, 5);
    tickets.push(t5);

    // T-1006. Lucía — when is my next session? (schedule, low, closed).
    var t6 = buildTicket({
      id: 'T-1006', clientId: 'C-3', clientName: 'Lucía Fernández', businessId: 'bella-piel',
      channel: 'chat', subject: '¿Cuándo es mi próxima sesión?',
      description: '¿Cuándo es mi próxima sesión? Quiero confirmar el día y la hora.',
      createdAt: '2026-12-04T09:20:00Z',
    }, base);
    soporte.triageTicket(t6);
    var res6 = soporte.resolveTicket(t6, {
      steps: ['Checked the appointment book', 'Confirmed the next session with the client'],
      escalated: false,
      text: 'the next session was confirmed with the client',
    });
    if (!res6.ticket) throw new Error('seed resolve failed for T-1006');
    t6.resolvedAt = '2026-12-04T10:00:00Z';
    t6.status = 'closed';
    soporte.addHistory(t6, 'closed', 'client confirmed the session — ticket closed');
    tickets.push(t6);

    // Rechecks (day 30 after delivery): María due 2026-12-15,
    // James due 2026-12-18, Carlos done 2026-11-27.
    var rechecks = [];
    var r1 = soporte.scheduleRecheck(clientById('C-1'), clientById('C-1').deliveredAt, base);
    if (!r1.recheck) throw new Error('seed recheck failed: ' + r1.error);
    rechecks.push(r1.recheck);
    var r2 = soporte.scheduleRecheck(clientById('C-2'), clientById('C-2').deliveredAt, base);
    if (!r2.recheck) throw new Error('seed recheck failed: ' + r2.error);
    rechecks.push(r2.recheck);
    var r3 = soporte.scheduleRecheck(clientById('C-5'), clientById('C-5').deliveredAt, base);
    if (!r3.recheck) throw new Error('seed recheck failed: ' + r3.error);
    r3.recheck.status = 'done';
    r3.recheck.completedAt = '2026-11-27T15:00:00Z';
    rechecks.push(r3.recheck);

    // Feedback to Cerebro Digital.
    var feedbacks = [];
    var f1 = soporte.recordFeedback(t5, 'what-to-improve', 'audio lessons need a pre-delivery check');
    if (!f1.feedback) throw new Error('seed feedback failed: ' + f1.error);
    feedbacks.push(f1.feedback);
    var f2 = soporte.recordFeedback(t2, 'process-gap', 'post-treatment reaction protocol needs a nurse callback step');
    if (!f2.feedback) throw new Error('seed feedback failed: ' + f2.error);
    feedbacks.push(f2.feedback);

    return {
      seededAt: base.toISOString(),
      business: catalog.BUSINESS,
      businesses: [catalog, catalogBellaPiel],
      clients: CLIENTS.map(function (c) {
        return { id: c.id, name: c.name, businessId: c.businessId, serviceId: c.serviceId, deliveredAt: c.deliveredAt, phone: c.phone, email: c.email };
      }),
      tickets: tickets,
      rechecks: rechecks,
      feedbacks: feedbacks,
      metrics: soporte.computeSupportMetrics(tickets, rechecks, feedbacks, base),
    };
  }

  function openTickets(data) {
    return (data.tickets || []).filter(function (t) {
      return ['open', 'triaging', 'diagnosing', 'resolving', 'waiting-client'].indexOf(t.status) !== -1;
    });
  }

  function pendingRechecks(data) {
    return (data.rechecks || []).filter(function (r) { return r.status === 'scheduled'; });
  }

  function breachedTickets(data, now) {
    return (data.tickets || []).filter(function (t) { return soporte.isSlaBreached(t, now); });
  }

  return {
    CLIENTS: CLIENTS,
    clientById: clientById,
    seedDemoData: seedDemoData,
    openTickets: openTickets,
    pendingRechecks: pendingRechecks,
    breachedTickets: breachedTickets,
  };
}));
