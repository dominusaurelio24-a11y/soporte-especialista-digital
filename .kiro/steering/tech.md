# Tech — Architecture decisions (DOM-19)

## Stack

| Layer | Technology | Reason |
|---|---|---|
| Frontend | HTML + CSS + vanilla JS | No framework, no build step — runs on GitHub Pages with zero install |
| Backend | Node.js + Express | Only to protect the Gemini API key; no ORM, no database |
| Live AI | Gemini free tier (Google AI Studio) | Free, no card required, available from Colombia |
| Data | In-memory + localStorage | Demo; no database required |
| Frontend deploy | GitHub Pages | Free, immediate public URL |
| Backend deploy | Render free tier | Free, enough for the demo |

## Rules that do not change

1. **No JS framework** (no React, no Vue, no Svelte). The reviewer must be able to open `index.html` and see the console work.
2. **No build step**. No webpack, vite, or compilers. `.js` and `.css` files are served directly.
3. **The Gemini API key never touches the browser or the repository.** It lives in `process.env.GEMINI_API_KEY` in the backend (Render). In local development, in a `.env` file that is in `.gitignore`. The Supervisor recovers it in AI Studio when deploying; its value is never written in the board, the chat, or the repo.
4. **The rules agent is the fallback, not the demo.** The main path uses Gemini to refine support replies. The fallback guarantees the demo does not break if the backend is down (the rules reply is always available, HTTP 200).
5. **One catalog of data per business.** `catalog.js` is the only file that changes to serve a second business. The engine, the console, and the panel do not change.
6. **Never push from the shared VM.** Bundle → scp to the Asus → verify hooks → push from the Asus. Deployment is done by the Supervisor.
7. **Kiro without credits: the build is done directly by the agent, not by Kiro.** The `.kiro` pattern (specs, steering, hooks, MCP) is kept as the DOMINUS demo standard, proven by Aura.
8. **DOM-19 is not DOM-15 and not DOM-06.** No outbound prospection in this repo. No chat for website visitors. The console is inbound post-delivery support for the operator and the delivered client.
9. **Never invent data.** Every metrics number is computed with the engine from the tickets; every diagnosis carries its evidence or labels the gap; what is missing is a gap, not a datum. No prices, dates, URLs, or testimonials are invented, and the specialist price (undecided) appears nowhere.

## Relevant file structure for tech

```
public/
  index.html          ← business website + chat widget + support console (no build scripts)
  dashboard.html      ← operator panel
  css/
    main.css          ← CSS variables for the visual system (support, clean)
  js/
    catalog.js        ← business 1 data (the only file that changes per business)
    catalog-bella-piel.js ← business 2 data (same shape)
    soporte.js        ← support engine (pure, no DOM)
    demo-data.js      ← fictional seed data
    console.js        ← console (render + DOM wiring)
    dashboard.js      ← operator panel (render + DOM wiring)
    i18n.js           ← EN/ES dictionary + toggle
server/
  server.js           ← Express: /api/health, /api/catalog, /api/catalogs, /api/chat, /api/ticket, /api/tickets, /api/tickets/:id, /api/triage, /api/diagnose, /api/resolve, /api/followup, /api/recheck, /api/rechecks, /api/feedback, /api/templates, /api/metricas
  mcp-soporte.js      ← MCP server stdio (support-catalog, support-triage, support-templates, support-metrics)
  package.json
  .env.example        ← GEMINI_API_KEY= (placeholder only)
tests/                ← target 100+ tests, node --test
```

## Code conventions

- Vanilla JS: named functions, no unnecessary classes, avoid `this` where possible.
- CSS: variables in `:root`, BEM for class names.
- No obvious comments. Comment only non-obvious decisions.
- Basic accessibility: WCAG AA contrast, `alt` on images, `aria-label` on icon buttons.
- Tests: `node:test` + `node:assert/strict`, no external framework. Run with `node --test` (automatic discovery; in Node 24 in this environment, `node --test tests/` fails treating `tests/` as a module, so the hook and the README use `node --test`).
