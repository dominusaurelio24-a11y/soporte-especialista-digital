# VIDEO-GUION — Especialista de Soporte V1 (demo, <3 min)

**Formato:** grabación de pantalla de la consola pública (GitHub Pages) + voz en off en español. Duración total objetivo: **2:45**. Todos los negocios y datos que aparecen son ficticios y están etiquetados como demo. El canal WhatsApp es simulado. La grabación la hace el Supervisor tras el despliegue (repo + Pages + Render con Gemini real); si el backend está caído, el guion indica la ruta por reglas.

## Escena 1 — El problema (0:00–0:20, 20 s)

- **Pantalla:** `index.html`, hero + los 8 pasos.
- **Voz:** «Este es el Especialista de Soporte V1 de DOMINUS. No busca clientes nuevos: atiende a los que ya compraron y fueron entregados. Cuando uno llega con un problema, lo recibe, lo clasifica, lo diagnostica, lo resuelve, confirma que quedó bien, lo revisa a los 30 días y lo convierte en aprendizaje. Todo en 8 pasos visibles.»
- **Nota en pantalla:** «Demo — negocios ficticios».

## Escena 2 — Chat demo: llega el problema (0:20–0:50, 30 s)

- **Pantalla:** chat widget. María González escribe: «No puedo entrar a la plataforma».
- **Voz:** «María compró el paquete de 12 semanas de inglés y ya fue entregada. Hoy no puede entrar a la plataforma. Escribe en el chat y el especialista responde enseguida: la escucha, le confirma que su caso quedó registrado y le pide lo que necesita para ayudarla.»
- **Acción:** se crea el ticket T-1001 y aparece en la lista de tickets.

## Escena 3 — Triage, diagnóstico y resolución (0:50–1:30, 40 s)

- **Pantalla:** ficha del ticket T-1001: triage (técnico, severidad alta, prioridad P2, SLA 8 horas), checklist de diagnóstico, pasos de resolución.
- **Voz:** «Triage: problema técnico, severidad alta, prioridad P2, con su SLA de 8 horas. Diagnóstico: qué pasó, cuándo empezó, qué ya intentó, en qué dispositivo — y si algo falta, es un hueco, no un dato inventado. Resolución: pasos guiados para volver a entrar. Y si no se puede resolver aquí, se escala a un humano, a la vista de todos.»
- **Acción:** señalar el triage con sus razones, el checklist y los pasos de resolución; mostrar el ticket T-1002 (reacción en la piel, crítico, escalado) como ejemplo de escalación.

## Escena 4 — Seguimiento y recheck (1:30–2:00, 30 s)

- **Pantalla:** seguimiento del ticket T-1005 (audio de la lección 4, resuelto, satisfacción 5) y rechecks R-2001 (María, vence 2026-12-15) y R-2003 (Carlos, hecho).
- **Voz:** «Resuelto no es cerrado: el especialista confirma con el cliente y le pregunta qué tan satisfecho quedó. Y a los 30 días de la entrega vuelve a revisar: el recheck día 30, el primer procedimiento de soporte. Lo que se aprende queda registrado como feedback para Cerebro Digital.»
- **Acción:** mostrar el follow-up con satisfacción 5 y el feedback F-3001 («audio lessons need a pre-delivery check»).

## Escena 5 — Panel del operador (2:00–2:25, 25 s)

- **Pantalla:** `dashboard.html`: tickets abiertos, SLAs con banderas de incumplimiento, resoluciones, rechecks, feedback, métricas.
- **Voz:** «Y el operador lo ve todo en un panel: tickets abiertos, SLAs con sus banderas, resoluciones, rechecks, feedback y métricas reales del trabajo — nada hardcodeado, todo calculado por el motor.»
- **Acción:** señalar un SLA con bandera y las métricas (abiertos, resueltos, satisfacción media, rechecks pendientes).

## Escena 6 — Segundo negocio (2:25–2:45, 20 s)

- **Pantalla:** cambiar al catálogo de Clínica Estética Bella Piel; ticket T-1002 de Lucía Fernández.
- **Voz:** «Y la misma plantilla sirve para otro negocio cambiando solo los datos: Clínica Estética Bella Piel, con sus propios clientes entregados y sus propios problemas. Eso es el Soporte V1: ningún cliente entregado se queda solo con su problema.»
- **Cierre en pantalla:** «Especialista de Soporte V1 — DOMINUS (demo)».

## Notas de producción

- Grabar en escritorio (1280×720 mínimo) y revisar también en móvil (la consola es responsive).
- Ruta IA real primero: las respuestas del chat deben venir refinadas por Gemini (vía `/api/chat`). Si el backend está caído, grabar la escena 2 con el borrador por reglas y decirlo en la voz («sin backend, borrador por reglas»).
- No mostrar nunca la clave Gemini, ni precios reales. Los precios visibles son precios de demo del catálogo, etiquetados como tales. El precio del especialista está sin decidir y no aparece en el bundle.
- Verificar antes de grabar: `node --test` en verde y la consola cargando sin errores en la consola del navegador.
