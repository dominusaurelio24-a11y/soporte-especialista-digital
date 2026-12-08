# Especialista de Soporte V1 — soporte entrante post-entrega, demo viva con IA real (DOMINUS)

**El Especialista de Soporte V1** es el sistema de soporte entrante post-entrega de DOMINUS, trabajando para un negocio ficticio de Miami («Academia Focus English»): un cliente que ya compró y fue entregado llega con un problema o una pregunta; el especialista lo recibe, lo clasifica con triage, lo diagnostica, lo resuelve (o lo escala a un humano), confirma la resolución y la satisfacción, programa el recheck del día 30 y realimenta al Cerebro Digital con lo aprendido — en 8 pasos visibles.

Es un Especialista Digital del catálogo **DOMINUS**. **No es DOM-15**: DOM-15 es prospección saliente (buscar negocios y escribirles). **No es DOM-06**: DOM-06 es un chat entrante en la web del negocio (otro producto, con otro nombre). La misma plantilla (catálogo + motor + consola) se convierte en el soporte de cualquier negocio cambiando solo el archivo de datos: el segundo negocio de demo es «Clínica Estética Bella Piel». Está construido sobre la plantilla de **Aura** y reutiliza la técnica de DOM-06/DOM-08/DOM-15 (diagnóstico, triage, seguimiento, panel, backend Node/Express + Gemini, tests), no su posicionamiento.

> **Function check — PASSED 2026-12-07.** Fuente de verdad: matriz `04-MATRIZ_ESPECIALISTAS_DIGITALES.md` §2.5 (20 Nov 2026) — objetivo: "atender problemas post-entrega y realimentar al Cerebro Digital (F1 §4.11, §14.32)"; estado: solo nombrado, sin documento propio ni artefactos; reutilizable: "el recheck día 30 de la propuesta Skanda como primer procedimiento de soporte". El PDF F1 no es accesible desde el entorno de construcción (Drive no conectado, comprobado 2026-12-07); el documento mejorado DOCS-ESPECIALISTAS (Agent 10) sigue pendiente en el tablero; los documentos del VPS no son accesibles desde este entorno. Builds previos revisados: DOM-06 (chat entrante en la web del negocio — el servicio de asistente IA en web, premium; NO es el Comercial, NO es Soporte), DOM-08 (especialista de Entrega), DOM-15 (Comercial V1, prospección saliente). NINGUNO es un build de Soporte; no existe una definición en conflicto. Gaps restantes, registrados con honestidad en `.kiro/specs/soporte-v1/requirements.md` §0.3: (a) no existe un documento de arquitectura propio de Soporte; los pasos más allá del objetivo de la matriz + el recheck día 30 los especifica el texto de la tarea DOM-19 (autorizado por David, confirmado por el Supervisor 2026-12-07); (b) PDF F1 no legible (Drive no conectado, comprobado 2026-12-07); (c) DOCS-ESPECIALISTAS (Agent 10) pendiente — si luego define Soporte de otra manera, ajustar la demo; (d) detalles del procedimiento de recheck día 30 de Skanda no disponibles aquí — el recheck se implementa según la especificación DOM-19; (e) la "próxima acción" de la matriz 2.5 (no crear aún el especialista) quedó superada por DOM-19 (decisión de David, dic 2026) que autoriza este build de demo.

---

## Demo

🌐 **URL pública:** _(pendiente de despliegue por el Supervisor — el repo aún no existe)_

📹 **Video demo:** _(pendiente de grabación tras el despliegue — ver VIDEO-GUION.md)_

---

## ¿Qué hace el Soporte V1?

| Función | Descripción |
|---|---|
| 8 pasos | Atender (problema entrante) → Triage → Diagnóstico → Resolución → Seguimiento → Recheck día 30 → Feedback a Cerebro Digital → Supervisión del operador — todos visibles |
| Atender | Cliente que ya compró y fue entregado escribe con un problema o pregunta (chat entrante) |
| Triage | Tipo, severidad, urgencia, prioridad (P1–P4) y SLA; razones listadas |
| Diagnóstico | Checklist de información + pasos para reproducir; lo que falta es un hueco, nunca un dato inventado |
| Resolución | Pasos guiados, o escalación explícita a un humano |
| Seguimiento | Confirmación de la resolución + satisfacción 1–5 |
| Recheck día 30 | Programado 30 días después de la entrega; pendientes y hechos visibles en el panel |
| Feedback | Entradas a Cerebro Digital: qué falló / qué mejorar / hueco de proceso / otro |
| Panel del operador | Tickets abiertos, SLAs con banderas de incumplimiento, resoluciones, rechecks, feedback, métricas |
| Plantillas | 5 plantillas bilingües EN/ES: acknowledgement, diagnosis-request, resolution, follow-up, recheck |
| Bilingüe | Consola completa EN/ES |
| IA en vivo | Gemini refina las respuestas de soporte (el borrador por reglas es el fallback y siempre funciona) |
| WhatsApp demo | Canal simulado etiquetado «demo», sin WhatsApp real |

---

## Cómo correrlo localmente

### Solo frontend (sin IA en vivo)

```bash
# No requiere instalación — abre directamente en el navegador
open public/index.html
```

### Con backend (IA en vivo via Gemini)

```bash
cd server
npm install
cp .env.example .env
# Agrega tu GEMINI_API_KEY de Google AI Studio en .env
node server.js
```

Luego abre `public/index.html` en el navegador. El frontend usa el backend cuando está disponible y el motor por reglas cuando no.

### Tests

```bash
node --test
```

### Variables de entorno

| Variable | Descripción |
|---|---|
| `GEMINI_API_KEY` | Clave gratuita de [Google AI Studio](https://aistudio.google.com) |
| `GEMINI_MODEL` | Modelo Gemini (default: `gemini-flash-lite-latest`) |
| `PORT` | Puerto del servidor (default: 3000) |

---

## Estructura del proyecto

```
soporte-especialista-digital/
├── .kiro/
│   ├── specs/soporte-v1/                # requirements, design, tasks
│   ├── steering/                        # product.md, tech.md, structure.md
│   ├── hooks/                           # run-tests.json
│   └── settings/mcp.json               # MCP server soporte-catalogue
├── public/
│   ├── index.html                       # Web del negocio + chat + consola de soporte (8 pasos + tickets)
│   ├── dashboard.html                   # Panel del operador
│   ├── css/                             # Estilos (soporte, limpio)
│   ├── js/                              # catalog, catalog-bella-piel, soporte, demo-data, console, dashboard, i18n
│   └── i18n/                            # Diccionarios EN/ES
├── server/
│   ├── server.js                        # Express + Gemini (17 endpoints)
│   └── mcp-soporte.js                   # MCP server (stdio)
├── tests/                               # objetivo 100+ tests, node --test
├── VIDEO-GUION.md                       # Guion del vídeo demo (<3 min)
├── LICENSE
└── README.md
```

---

## Precio

**No hay precio en este bundle.** El precio del especialista está SIN DECIDIR: no aparece en el código, ni en la demo, ni en la documentación, ni en los tests. Los precios que aparecen en los catálogos son precios de demo de los paquetes ficticios de los negocios (etiquetados "demo price"), no precios reales ni el precio del especialista.

## Despliegue

- **Nunca push desde la VM compartida:** bundle → scp al Asus → verificar hooks → push desde el Asus. El despliegue lo hace el Supervisor.
- **Clave Gemini:** se recupera en AI Studio al desplegar y se pone directo en el env de Render. Nunca se escribe su valor en el repo, el tablero ni el chat.
- **Despliegue del Supervisor:** repo + Pages + Render + clave Gemini en el env de Render (nunca escrita en el repo, el tablero ni el chat) + verificación en vivo + vídeo demo.
