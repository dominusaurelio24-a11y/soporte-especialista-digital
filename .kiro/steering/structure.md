# Structure — Repository layout (DOM-19)

Canonical reference for the file layout. Every session must respect this structure and must not create files outside it without updating this document.

```
soporte-especialista-digital/
│
├── .kiro/
│   ├── specs/
│   │   └── soporte-v1/
│   │       ├── requirements.md        ← acceptance criteria per requirement (incl. function check §0)
│   │       ├── design.md              ← architecture, components, decisions
│   │       └── tasks.md               ← tasks per session with status [x]/[ ]
│   ├── steering/
│   │   ├── product.md                 ← what the Support V1 is, who it serves, tone
│   │   ├── tech.md                    ← stack, rules that do not change, conventions
│   │   └── structure.md               ← this file
│   ├── hooks/
│   │   └── run-tests.json             ← hook: run tests on saving js/tests
│   └── settings/
│       └── mcp.json                   ← MCP server soporte-catalogue
│
├── public/
│   ├── index.html                     ← business website + chat widget + support console (8 steps + tickets)
│   ├── dashboard.html                 ← operator panel (tickets, SLAs, resolutions, rechecks, feedback, metrics)
│   ├── css/
│   │   └── main.css                   ← variables, reset, typography, layout, console
│   ├── js/
│   │   ├── catalog.js                 ← business 1 data (the only file that changes per business)
│   │   ├── catalog-bella-piel.js      ← business 2 data (same shape)
│   │   ├── soporte.js                 ← support engine: triage, diagnosis, resolution, follow-up, recheck, feedback, templates, metrics (no DOM)
│   │   ├── demo-data.js               ← fictional seed data (no DOM)
│   │   ├── console.js                 ← support console (render + wiring)
│   │   ├── dashboard.js               ← operator panel (render + wiring)
│   │   └── i18n.js                    ← EN/ES toggle + dictionary
│   └── i18n/
│       ├── en.json                    ← EN strings
│       └── es.json                    ← ES strings
│
├── server/
│   ├── server.js                      ← Express: /api/health, /api/catalog, /api/catalogs, /api/chat, /api/ticket, /api/tickets, /api/tickets/:id, /api/triage, /api/diagnose, /api/resolve, /api/followup, /api/recheck, /api/rechecks, /api/feedback, /api/templates, /api/metricas
│   ├── mcp-soporte.js                 ← MCP server stdio
│   ├── package.json
│   └── .env.example                   ← GEMINI_API_KEY= (placeholder only)
│
├── tests/
│   ├── triage.test.js                 ← ticket creation, triage EN/ES, priority, SLA
│   ├── diagnosis.test.js              ← diagnosis, gaps, reproduce
│   ├── resolution.test.js             ← resolution, escalation, follow-up, satisfaction
│   ├── recheck-feedback.test.js       ← day-30 recheck, feedback to Cerebro Digital
│   ├── templates.test.js              ← 5 templates EN/ES
│   ├── metricas.test.js               ← support metrics panel
│   ├── chat.test.js                   ← message classification, rules replies
│   ├── i18n.test.js                   ← EN/ES dictionary
│   ├── catalogos.test.js              ← catalog as pure data (2 businesses)
│   ├── demo-data.test.js              ← seed data
│   ├── console.test.js                ← console render
│   ├── server.test.js                 ← HTTP endpoints, rules path without Gemini key
│   └── mcp.test.js                    ← MCP server (JSON-RPC)
│
├── VIDEO-GUION.md                     ← video script (<3 min)
├── .gitignore                         ← node_modules, .env — NEVER .kiro
├── LICENSE                            ← MIT
└── README.md                          ← what it is, how to run, demo URL, how the template was used
```

## Structure rules

- `.kiro/` **never** goes in `.gitignore`. It is part of the DOMINUS demo standard.
- `server/.env` **always** goes in `.gitignore`. The Gemini key never touches the repo.
- `public/js/catalog.js` is the only business data file. The engine imports it; the backend uses it too (same module). For the second business, `catalog-bella-piel.js` is used instead — without touching anything else.
- All frontend JS files are classic scripts (no ES modules), loaded with `<script src="...">` in order in the HTML. No `import`/`export` in the browser.
- `public/js/soporte.js` is pure logic (no DOM): browser, backend, and tests import it the same way.
