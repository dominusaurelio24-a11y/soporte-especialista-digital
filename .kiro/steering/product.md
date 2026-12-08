# Product — Especialista de Soporte V1, soporte entrante post-entrega (DOM-19)

## What the Support Specialist V1 is

The Especialista de Soporte V1 is an **inbound post-delivery support** system working for DOMINUS (and as a service, for the client business): a client who already bought and was delivered arrives with a problem or a question; the specialist receives it, triages it, diagnoses it, resolves it (or escalates it to a human), follows up to confirm the resolution and satisfaction, schedules the day-30 recheck, and feeds what was learned back to Cerebro Digital. Patient, precise, and honest about what it does not know — never inventing a cause, a price, or a fix.

Function check passed 2026-12-07. Source: matrix `04-MATRIZ_ESPECIALISTAS_DIGITALES.md` §2.5 (20 Nov 2026) — objective "atender problemas post-entrega y realimentar al Cerebro Digital (F1 §4.11, §14.32)"; state: only named, no own document or artifacts; reusable: "el recheck día 30 de la propuesta Skanda como primer procedimiento de soporte". The F1 PDF was not readable (Drive not connected, checked 2026-12-07); DOCS-ESPECIALISTAS (Agent 10) is still pending; prior builds DOM-06 (inbound web chat, another product), DOM-08 (Delivery), DOM-15 (Commercial V1, outbound prospection) contain no Support build and no conflicting definition. Remaining gaps (a)–(e) are recorded in `.kiro/specs/soporte-v1/requirements.md` §0.3.

It is the Support specialist of the DOMINUS catalog. **It is NOT DOM-15**: DOM-15 is outbound prospection (finding businesses, writing to strangers). **It is NOT DOM-06**: DOM-06 is an inbound chat on the business website (the premium web-assistant service, another product). Support is inbound too, but only for clients who already bought and were delivered — post-delivery problems, not visitors, not prospects. The 8 flow steps, all visible in the demo:

1. Attend (inbound problem) · 2. Triage (type, severity, urgency, priority, SLA) · 3. Diagnose (info checklist + reproduce) · 4. Resolve (guided steps, or escalation to a human) · 5. Follow-up (confirm resolution + satisfaction) · 6. Day-30 recheck · 7. Feedback to Cerebro Digital · 8. Operator oversight (tickets, SLAs, resolutions, rechecks, feedback, metrics).

## Who it serves

- **The delivered client** (in the demo: a student of Academia Focus English, or a patient of Clínica Estética Bella Piel) — bought a package, was delivered, and now has a problem (cannot log in, a double charge, a schedule change, a reaction after a session) and wants it fixed without waiting days.
- **The business** — wants every post-delivery problem answered fast, tracked, and closed, with SLAs it can see.
- **Operator / Publication** — wants to see open tickets, SLAs with breach flags, resolutions, rechecks, feedback, and metrics on one screen, with human control (escalate, take over, close).
- **Supervisor / reviewer** — wants to see a real, bilingual product with live AI and evidence that the template is reusable (second business changing only the data).

## Central value proposition

> No delivered client is left alone with a problem: every issue is received, classified, diagnosed, resolved or escalated, confirmed, rechecked at day 30, and turned into feedback that improves the next delivery.

## Tone and voice

- Warm, brief, professional. Says what it will do and when, and what it needs from the client.
- Answers ONLY from the catalog + the ticket. A missing piece of information is a gap to ask about, never a datum to invent.
- Presents itself always as the AI assistant — never pretends to be human.
- Replies in the client's language (EN/ES).
- Escalation is honest: when it cannot fix it, it says so and hands it to a human, visibly.

## What the Support V1 does NOT do

- No outbound prospection. It never writes to people who have not bought.
- No payments. No real SMS, emails, or WhatsApp (the WhatsApp channel is simulated and labeled «demo»).
- No invented prices, dates, URLs, or testimonials. The specialist price is UNDECIDED: it appears nowhere in this bundle.
- No real-business data. All businesses, people, phones, and webs are fictional and labeled demo.
- No chat for website visitors (that is DOM-06, another product). No prospecting (that is DOM-15, another product).

## Operator panel (mandatory in the demo)

Open tickets + SLAs with breach flags + resolutions + rechecks + feedback + metrics (open, by status, by type, by severity, SLA breached, resolved, average resolution hours, average satisfaction, rechecks pending, rechecks done, feedback count). Five bilingual templates (acknowledgement, diagnosis-request, resolution, follow-up, recheck). Human-in-the-loop: escalation, operator takeover, close after confirmation.

## Fictional business 1: Academia Focus English

- **Name:** Academia Focus English
- **City:** Miami, FL (fictional)
- **Phone:** (305) 555-xxxx (fictional)
- **Web:** *.example.com (fictional)
- **Clients bought:** a 12-week English package, delivered.
- **Demo services:** 12-week English package, conversation club, exam prep (see full catalog in `js/catalog.js`, demo prices labeled "demo price").
- **Demo clients:** María González (delivered 2026-11-15), James Carter (delivered 2026-11-18), Carlos Méndez (delivered 2026-10-28).

## Second business (template test): Clínica Estética Bella Piel

- **Name:** Clínica Estética Bella Piel
- **City:** Miami, FL (fictional)
- **Clients bought:** a 5-session treatment package, delivered.
- **Demo services:** 5-session treatment package, facial, consultation (see `js/catalog-bella-piel.js`, demo prices labeled "demo price").
- **Demo clients:** Lucía Fernández (delivered 2026-11-20), Ana Ruiz (delivered 2026-11-22).
