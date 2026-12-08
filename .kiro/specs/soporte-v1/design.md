# Design — Especialista de Soporte V1 (DOM-19)

## Architecture

```
┌──────────────────────────────┐   ┌──────────────────────────────┐
│  GitHub Pages (static)       │   │  Render (Node/Express)       │
│  public/index.html           │   │  server/server.js            │
│  public/dashboard.html       │   │  GEMINI_API_KEY (env)        │
│  public/js/soporte.js ───────┼──▶│  /api/health … /api/         │
│  public/js/catalog*.js       │   │  metricas (Gemini refine)    │
│  public/js/demo-data.js      │   └──────────────────────────────┘
│  public/js/console.js        │
│  public/js/dashboard.js      │
│  public/js/i18n.js           │
└──────────────────────────────┘
```

The engine (`soporte.js`) is pure logic with no DOM and is shared between browser, backend, and tests (UMD pattern, as in DOM-06/DOM-08/DOM-15). The catalog is pure data: changing business = changing `catalog.js` for `catalog-bella-piel.js`. Support is INBOUND post-delivery: a delivered client arrives with a problem; the system triages, diagnoses, resolves (or escalates), follows up, schedules the day-30 recheck, and feeds back to Cerebro Digital.

## Components

### soporte.js — engine (no DOM, UMD global `SoporteEngine`)

- `FLOW_STEPS`: the 8 flow steps with EN/ES labels (attend → triage → diagnose → resolve → follow-up → recheck → feedback → oversight).
- `TEMPLATES`, `ISSUE_TYPES`, `SEVERITIES`, `STATUSES`: constants. Types `technical | billing | schedule | content | access | other`. Severities `low | medium | high | critical`. Statuses `open | triaging | diagnosing | resolving | waiting-client | resolved | closed`. Priority `P1 (critical) | P2 (high) | P3 (medium) | P4 (low)`.
- `createTicket(data, now)` → `{ok, ticket}` or `{ok:false, error}`. data: `{clientId, clientName, businessId, channel, subject, description}`. Auto-detects type/severity/urgency from EN/ES keywords in subject+description; computes priority and `slaDue` (SLA hours by severity, clock hours for demo, labeled).
- `triageTicket(ticket)` → `{type, severity, urgency, priority, slaDue, reasons[]}`.
- `slaDueFor(severity, createdAt)` → ISO string. `isSlaBreached(ticket, now)` → boolean. SLA hours: critical 4, high 8, medium 24, low 72.
- `diagnoseTicket(ticket, answers)` → `{diagnosis:{cause, evidence[], nextSteps[], reproduced}}`. answers: `{whatHappened, whenItStarted, stepsTried, deviceOrContext}` (any may be empty strings; missing info is listed as a gap, never invented).
- `resolveTicket(ticket, resolution)` → `{ticket, resolution:{steps[], escalated, text}}`. resolution: `{steps[], escalated:boolean, text}`.
- `followUpTicket(ticket, satisfaction)` → `{followup:{message, satisfaction, confirmed}}`. Satisfaction 1–5.
- `scheduleRecheck(client, deliveredAt, now)` → `{recheck:{id, clientId, scheduledFor: deliveredAt + 30 days, status:'scheduled'}}`.
- `recordFeedback(ticket, category, note)` → `{feedback:{id, ticketId, category, note, sentToCerebro:true, createdAt}}`. Category: `what-failed | what-to-improve | process-gap | other`.
- `computeSupportMetrics(tickets, rechecks, feedbacks)` → `{open, byStatus, byType, bySeverity, slaBreached, resolved, avgResolutionHours, satisfactionAvg, rechecksPending, rechecksDone, feedbackCount}`.
- `renderTemplate(templateId, lang, vars)` → `{ok, text}` or `{ok:false, error}`. 5 templates: `acknowledgement`, `diagnosis-request`, `resolution`, `follow-up`, `recheck`. Each `{en, es}` with `{name}` and `{ticketId}` placeholders.
- `classifyMessage(text)` → `{intent: 'problem'|'question'|'thanks'|'escalate'|'followup'|'greeting'|'other', lang}`.
- `composeReply(ticket, message, lang)` → `{text, via:'rules', intent}` — rules-based chat reply from templates + ticket context.

### catalog.js / catalog-bella-piel.js — pure data

Same shape: `BUSINESS {name, nameEs, address, phone, city, type}`, `HOURS {openDays, closedDays, openTime, closeTime, label:{en,es}}`, `SERVICES [{id, icon, durationMin, priceUSD, name:{en,es}, description:{en,es}}]`, `SUPPORT {slaHours:{critical:4, high:8, medium:24, low:72}, channels:['chat','whatsapp-demo','email-demo']}`, `listServices()`, `getService(id)`. Business 1: Academia Focus English, Miami — clients bought a 12-week English package, delivered. Services (demo prices, labeled "demo price"): 12-week English package, conversation club, exam prep. Business 2: Clínica Estética Bella Piel, Miami — clients bought a 5-session treatment package, delivered. Services (demo prices, labeled): 5-session treatment package, facial, consultation. All phones `(305) 555-xxxx`, webs `*.example.com`, fictional.

### demo-data.js — fictional seed (UMD, factory(catalog, catalogBellaPiel, soporte))

`seedDemoData(now)` → `{tickets, clients, rechecks, feedbacks}`. Every number computed with the real engine, never hard-coded.
- Clients (5): María González (Academia, 12-week package, delivered 2026-11-15); James Carter (Academia, delivered 2026-11-18); Lucía Fernández (Bella Piel, 5-session package, delivered 2026-11-20); Ana Ruiz (Bella Piel, delivered 2026-11-22); Carlos Méndez (Academia, delivered 2026-10-28).
- Tickets (6): T-1001 María — "No puedo entrar a la plataforma" (technical, high, open); T-1002 Lucía — "Reacción en la piel tras la sesión" (technical, critical, diagnosing, escalated); T-1003 James — "Quiero cambiar mi horario de clases" (schedule, medium, open); T-1004 Ana — "Me cobraron dos veces la sesión" (billing, high, resolving); T-1005 María — "El audio de la lección 4 no se escucha" (content, low, resolved, satisfaction 5); T-1006 Lucía — "¿Cuándo es mi próxima sesión?" (schedule, low, closed).
- Rechecks (3): R-2001 María (scheduled, due 2026-12-15); R-2002 James (scheduled, due 2026-12-18); R-2003 Carlos (done, 2026-11-27).
- Feedbacks (2): F-3001 from T-1005 — "audio lessons need a pre-delivery check" (what-to-improve); F-3002 from T-1002 — "post-treatment reaction protocol needs a nurse callback step" (process-gap).

### console.js / dashboard.js — views

`console.js` renders the 8 flow steps, the inbound chat widget, the tickets list, the new-ticket form, ticket detail with the flow triage → diagnose → resolve → follow-up, templates, and recheck info; it uses the local engine when the backend is absent and `fetch /api/*` when available (mirror of the pattern `console.js`). `dashboard.js` is the operator panel: open tickets, SLAs with breach flags, resolutions, rechecks, feedback, metrics. Pure render (strings) + DOM wiring; demo persistence in localStorage.

### i18n.js — bilingual

` t(key, lang)`, `setLang`, `getLang`, EN/ES dictionary for every UI string (nav, console, panel, statuses, types, buttons). `public/i18n/` directory with `.gitkeep` (mirror pattern).

### server.js — backend

Express + cors + dotenv + optional `@google/generative-ai`. Serves `../public` statically. Requires `../public/js/catalog.js`, `catalog-bella-piel.js`, `soporte.js`, `demo-data.js`. `GEMINI_MODEL` env default `gemini-flash-lite-latest`. System prompt built from the catalog as ground truth (support behaviour rules: warm, brief, answer ONLY from catalog + ticket, never invent prices/hours/testimonials/real-business data, say you are the AI assistant). State in memory seeded with `demo-data.js`. Exports the app + helpers for tests (`module.exports = app` etc., mirror pattern). `if (require.main === module)` starts the listener on `PORT || 3000`.

Endpoints:

| Method + path | Body | Response |
|---|---|---|
| `GET /api/health` | — | `{status:'ok', gemini:boolean, model}` — without a key → `{"status":"ok","gemini":false}` |
| `GET /api/catalog` | — | business 1 + hours + services + support |
| `GET /api/catalogs` | — | both businesses |
| `POST /api/chat` | `{message, lang?, ticketId?, rules?}` | `{text, via:'rules'\|'gemini', intent, ticketId?}`. Rules path ALWAYS works (200). Gemini refines when configured and `rules` is not true; if the Gemini call fails, fall back to the rules reply (never break the demo). |
| `POST /api/ticket` | `{clientId, clientName, businessId, channel, subject, description}` | 201, created ticket |
| `GET /api/tickets` | — | ticket list |
| `GET /api/tickets/:id` | — | one ticket |
| `POST /api/triage` | `{ticket}` | `{ticket, triage}` |
| `POST /api/diagnose` | `{ticketId, answers}` | `{diagnosis}` |
| `POST /api/resolve` | `{ticketId, resolution}` | `{ticket, resolution}` |
| `POST /api/followup` | `{ticketId, satisfaction?}` | `{followup}` |
| `POST /api/recheck` | `{clientId}` | 201, `{recheck}` |
| `GET /api/rechecks` | — | pending rechecks |
| `POST /api/feedback` | `{ticketId, category, note}` | 201, `{feedback}` |
| `GET /api/feedback` | — | feedback list |
| `GET /api/templates` | — | the 5 templates EN/ES |
| `GET /api/metricas` | — | `computeSupportMetrics(...)` |

`server/package.json`: name `soporte-v1-backend`, deps `@google/generative-ai ^0.21.0`, `cors ^2.8.5`, `dotenv ^16.4.5`, `express ^4.18.2`, engines node `>=18`, scripts dev/start `node server.js`, version 1.0.0. `server/.env.example`: placeholders ONLY (`GEMINI_API_KEY=`, `GEMINI_MODEL=gemini-flash-lite-latest`, `PORT=3000`).

### mcp-soporte.js — MCP stdio

Stdio MCP server mirroring `mcp-comercial.js` (read it first). Tools: `support-catalog`, `support-triage`, `support-templates`, `support-metrics`. Read-only: no tool writes, books, or contacts anything. Protocol: newline-delimited JSON on stdin, responses on stdout, logs on stderr only; handles initialize, notifications/initialized, tools/list and tools/call; unknown methods → -32601, unknown tools → -32602, malformed JSON → -32700.

## Data model

- **Ticket:** `{id, clientId, clientName, businessId, channel, subject, description, type, severity, urgency, priority, status, createdAt, slaDue, history:[{at, by, note}], resolution:null, satisfaction:null}`.
- **Client:** `{id, name, businessId, package, deliveredAt}` (seed data; the package is the delivered service from the catalog).
- **Recheck:** `{id, clientId, scheduledFor, status}` — status `scheduled | done`.
- **Feedback:** `{id, ticketId, category, note, sentToCerebro, createdAt}`.
- **Template:** `{id, en, es}` with `{name}` and `{ticketId}` placeholders.

## Decisions

- **No framework, no build step** (DOMINUS/Aura standard).
- **UMD classic scripts only** — no ES modules, so the frontend works on GitHub Pages and the backend can `require()` the same files.
- **SLA in clock hours for the demo, labeled as such** — the demo does not model business hours; breach flags are computed from `slaDue` vs now.
- **Rules first, Gemini as refinement** — the rules reply is always available; Gemini never changes a fact or a number, only wording.
- **Missing info is a gap, never an invention** — diagnosis answers may be empty; triage with no signal stays low severity and is flagged for the operator.
- **Escalation is explicit and visible** — an escalated ticket stays in the panel until a human closes it.
- **The specialist price is undecided and appears nowhere** — catalog prices are demo prices of the fictional businesses' packages, labeled "demo price", not the specialist's price.
- **Support is inbound only** — no prospecting, no outbound contact, no DOM-15 content reused.
