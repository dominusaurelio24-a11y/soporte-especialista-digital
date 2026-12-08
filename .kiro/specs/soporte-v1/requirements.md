# Requirements — Especialista de Soporte V1 (DOM-19)

## 0. Function check — PASSED 2026-12-07

The function check (skill: verify a DOMINUS specialist definition before build) passed on 2026-12-07. This section is the record of that check and is part of the requirements: the demo must perform exactly the function verified here, and nothing else under the Support name.

### 0.1 Sources consulted

| Source | Date / status | What it says |
|---|---|---|
| Matrix `04-MATRIZ_ESPECIALISTAS_DIGITALES.md`, §2.5 Especialista de Soporte — read at `~/workspace/user/files/04-matriz-especialistas-digitales.md` | 20 Nov 2026 | Objective: "atender problemas post-entrega y realimentar al Cerebro Digital (F1 §4.11, §14.32)". State: only named; no own document or artifacts. Dependencies: Entrega; Cerebro Digital. Reusable: "el recheck día 30 de la propuesta Skanda como primer procedimiento de soporte". |
| Google Drive (F1 architecture PDF, §4.11, §14.32) | NOT accessible — checked 2026-12-07 | Drive is not connected in this environment (sign-in wall). The F1 PDF could not be read directly; matrix 04 is the newest available source. No newer version could be searched. |
| DOCS-ESPECIALISTAS improved document (Agent 10) | Still pending on the board — could not be consulted | If it later defines Support differently, adjust the demo. |
| VPS documents | Not accessible from this environment | Could not be consulted. |
| Prior builds checked for a conflicting definition | DOM-06, DOM-08, DOM-15 checked | DOM-06 (inbound chat on the business website — the premium web-assistant service; NOT the Commercial, NOT Support), DOM-08 (Delivery specialist), DOM-15 (Commercial V1, outbound prospection). NONE is a Support build; no conflicting definition exists. |

**Inbound vs outbound:** this build is INBOUND — a client who already bought and was delivered arrives with a problem. It is NOT outbound prospection. Do NOT copy DOM-15's prospecting content/positioning or DOM-06's web-assistant positioning.

**Name stands (function check passed):** Especialista de Soporte / repo `soporte-especialista-digital`.

### 0.2 Function-step table (source order)

Source: matrix 04 §2.5 + DOM-19 task text. Every step is present in this build.

| # | Step (source: matrix 04 §2.5 + DOM-19 task text) | Build performs | Status |
|---|---|---|---|
| 1 | Atender problemas post-entrega (matrix objective) | Client who already bought writes with a problem/question (inbound chat) | present |
| 2 | Triage / classify the problem | Triage: type, severity, urgency, priority, SLA due | present |
| 3 | Diagnose (gather info, verify/reproduce) | Diagnosis flow: info checklist + reproduce steps | present |
| 4 | Resolve (guided fix / escalation) | Resolution: guided steps, or escalation to a human | present |
| 5 | Follow-up (confirm resolution + satisfaction) | Follow-up flow with satisfaction | present |
| 6 | Day-30 recheck (matrix reusable procedure) | Scheduled recheck 30 days after delivery | present |
| 7 | Feedback to Cerebro Digital (matrix objective) | Feedback loop entries sent to Cerebro Digital | present |
| 8 | Operator oversight (tickets, SLAs) | Operator panel: tickets, SLAs, resolutions, rechecks, feedback, metrics | present |

### 0.3 Remaining gaps (recorded honestly)

- (a) No standalone Support architecture document exists; steps beyond the matrix objective + day-30 recheck are specified by DOM-19's task text (authorized by David, confirmed by the Supervisor 2026-12-07).
- (b) F1 PDF not readable (Drive not connected, checked 2026-12-07).
- (c) DOCS-ESPECIALISTAS (Agent 10) pending — if it later defines Support differently, adjust the demo.
- (d) Skanda day-30 recheck procedure details not available here — recheck implemented per DOM-19 spec.
- (e) Matrix 2.5's "próxima acción" (don't create the specialist yet) was superseded by DOM-19 (David's decision, Dec 2026) authorizing this demo build.

## 1. Inbound post-delivery support in 8 flow steps

**1.1** The console shows the 8 flow steps: Attend (inbound problem) → Triage → Diagnose → Resolve → Follow-up → Day-30 recheck → Feedback to Cerebro Digital → Operator oversight.
**1.2** The system is INBOUND: the client already bought and was delivered, then arrives with a problem or question. It never prospects, never contacts people who have not bought, and never sells to a stranger. That is DOM-15's job, not this one.
**1.3** Support serves the clients Entrega (DOM-08) already delivered — continuity with DOM-08: the same two fictional businesses and the same delivered clients.

## 2. Tickets and triage

**2.1** A ticket is created from an inbound message: client, business, channel, subject, description. Ticket shape (see design.md): `{id, clientId, clientName, businessId, channel, subject, description, type, severity, urgency, priority, status, createdAt, slaDue, history, resolution, satisfaction}`.
**2.2** Triage classifies every ticket: type (`technical | billing | schedule | content | access | other`), severity (`low | medium | high | critical`), urgency, priority (`P1 (critical) | P2 (high) | P3 (medium) | P4 (low)`), and SLA due date.
**2.3** Type/severity/urgency are auto-detected from EN/ES keywords in subject + description; the triage result lists its reasons. A ticket with no detectable signal is triaged at the lowest severity and flagged for operator review — never silently upgraded.
**2.4** SLA hours by severity (clock hours for the demo, labeled as such): critical 4, high 8, medium 24, low 72. Breach is computed against the ticket's `slaDue` and shown with a flag in the operator panel.
**2.5** Ticket statuses: `open | triaging | diagnosing | resolving | waiting-client | resolved | closed`. Status transitions follow the flow order; a closed ticket is never reopened silently — a new message from the client creates a new ticket linked by client.

## 3. Diagnosis

**3.1** Diagnosis gathers information with a checklist: what happened, when it started, steps already tried, device or context. Any answer may be empty; missing information is listed as a gap, never invented.
**3.2** Diagnosis records cause, evidence, next steps, and whether the problem was reproduced (`diagnosis: {cause, evidence[], nextSteps[], reproduced}`).
**3.3** A diagnosis without evidence is a hypothesis, labeled as such; it never presents an inference as a verified cause.

## 4. Resolution and escalation

**4.1** Resolution is guided steps, or escalation to a human (`resolution: {steps[], escalated, text}`). Escalation is explicit: an escalated ticket stays visible in the panel as escalated until a human closes it.
**4.2** Resolution text answers ONLY from the catalog + the ticket. It never invents prices, hours, services, testimonials, or real-business data.
**4.3** A ticket is `resolved` only after the resolution steps are recorded; it is `closed` only after follow-up confirms it (see §5).

## 5. Follow-up and satisfaction

**5.1** Follow-up confirms the resolution and asks for satisfaction 1–5 (`followup: {message, satisfaction, confirmed}`).
**5.2** A ticket with satisfaction recorded and confirmed moves to `closed`. A ticket whose client does not confirm stays `waiting-client` and remains visible in the panel.
**5.3** Satisfaction feeds the metrics (average satisfaction across closed tickets); no satisfaction value is invented for a ticket that has none.

## 6. Day-30 recheck

**6.1** A recheck is scheduled 30 days after delivery (`scheduledFor: deliveredAt + 30 days`, status `scheduled`) — the reusable procedure from the Skanda proposal named in matrix 04 §2.5.
**6.2** Recheck details beyond that (the Skanda procedure itself) were not available at build time (gap (d)); the recheck is implemented per the DOM-19 spec: schedule, list pending, mark done.
**6.3** Pending and done rechecks are visible in the operator panel; a recheck is never marked done without an operator action.

## 7. Feedback to Cerebro Digital

**7.1** Every resolved problem can produce a feedback entry sent to Cerebro Digital (`feedback: {id, ticketId, category, note, sentToCerebro: true, createdAt}`).
**7.2** Feedback categories: `what-failed | what-to-improve | process-gap | other`. The note is the operator's or the system's own wording from the ticket; it never invents a failure that did not happen.
**7.3** Feedback is listed in the operator panel and counted in the metrics.

## 8. Operator panel

**8.1** The panel (`dashboard.html`) shows: open tickets, SLAs with breach flags, resolutions, rechecks, feedback, and metrics — all from the same in-memory seed + live state as the console.
**8.2** Metrics (`computeSupportMetrics`): open, by status, by type, by severity, SLA breached, resolved, average resolution hours, average satisfaction, rechecks pending, rechecks done, feedback count. Every number is computed with the real engine from the tickets, never hard-coded.

## 9. Templates

**9.1** Five bilingual (EN/ES) templates, rendered with `{name}` and `{ticketId}` placeholders: `acknowledgement`, `diagnosis-request`, `resolution`, `follow-up`, `recheck`.
**9.2** `renderTemplate(templateId, lang, vars)` returns `{ok, text}` or `{ok:false, error}` for an unknown template id or missing variables. Template text never contains a price, a real business name, or a testimonial.

## 10. Chat (rules + Gemini)

**10.1** The chat classifies each inbound message (`classifyMessage`): intent `problem | question | thanks | escalate | followup | greeting | other`, plus detected language.
**10.2** The rules engine composes replies from templates + ticket context (`composeReply` → `{text, via: 'rules', intent}`). The rules path ALWAYS works (HTTP 200).
**10.3** When Gemini is configured and the caller does not force rules, Gemini refines the reply without changing any fact or number; if the Gemini call fails, the reply falls back to the rules reply — the demo never breaks.
**10.4** The assistant presents itself as the AI assistant, warm and brief, and answers ONLY from the catalog + the ticket.

## 11. Bilingual and demo

**11.1** Interface fully bilingual EN/ES (chat + console + panel) via `public/js/i18n.js` (`t(key, lang)`, `setLang`, `getLang`, dictionary).
**11.2** Catalog as pure data: the same system works for a second fictional business changing only the data file (Academia Focus English → Clínica Estética Bella Piel).
**11.3** All businesses, people, phones (`(305) 555-xxxx`), and webs (`*.example.com`) in the demo are fictional and labeled demo. Demo prices in the catalogs are labeled "demo price" only.
**11.4** The simulated WhatsApp channel is labeled 'demo' wherever shown. No real payments, no real WhatsApp, no real contact with any client.

## 12. Backend with live AI

**12.1** Node/Express + Gemini via `GEMINI_API_KEY` in env; `GEMINI_MODEL` default `gemini-flash-lite-latest`. Without a key, `/api/health` reports `{"status":"ok","gemini":false}` and the chat still works via rules.
**12.2** The rules draft is the fallback; Gemini refines wording without changing any fact or number.
**12.3** No Gemini key in the repo (no real value, no fake value); `.env.example` contains placeholders only.

## 13. Tests and video

**13.1** Automated tests with `node --test`, target 100+ tests, all green.
**13.2** Video demo <3 min with script (see VIDEO-GUION.md): problem → chat demo → triage/diagnosis/resolution → follow-up/recheck → panel → second business.

## 14. Hard rules

**14.1** No invented prices, dates, URLs, or testimonials. The specialist price is UNDECIDED: it appears nowhere in this bundle — not in UI, docs, code comments, or tests.
**14.2** No secrets anywhere in the bundle. No API keys. `.env.example` contains placeholders only.
**14.3** No outbound prospection. No copying DOM-15's prospecting content/positioning or DOM-06's web-assistant positioning. Support is INBOUND post-delivery support.
**14.4** No publishing, no announcing, no contacting anyone from the demo. Deployment is the Supervisor's job after the bundle is delivered.
