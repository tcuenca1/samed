# Catálogo de métricas del producto — SAMed

ID: CI-901 · Versión: v1 · Fecha: 2026-12-15 · Dueño: Terry · Estado: Vigente (umbrales aprobados en `ACT-003`)
Reemplaza a `Catalogo_Metricas_v0.md`. Responde al enunciado Fase 9 y §12. Se calcula en `v1.0.0` ("antes") y en `v1.1.0` ("después" del `RFC-001`).

## 1. Cómo leer este catálogo

- Enfoque GQM (objetivo → pregunta → métrica): cada métrica responde una pregunta de ingeniería y lleva a una decisión.
- Regla de validez (§12): una métrica sin fuente, fórmula, unidad, umbral e interpretación no es evidencia cuantitativa.
- Todos los umbrales fueron fijados formalmente en `ACT-003` (`2026-12-15`). **Ningún valor medido aparece aquí:** todos los resultados permanecen en `"Sin dato"` hasta la medición real sobre `v1.0.0` y `v1.1.0`.

## 2. Objetivos y preguntas de ingeniería

| Objetivo | ID | Pregunta |
|---|---|---|
| G1. El proceso crítico PN-05 es confiable | Q1 | ¿La administración de dosis está disponible cuando enfermería la necesita? |
| | Q2 | ¿El sistema se recupera rápido de los fallos? |
| | Q3 | ¿La operación crítica responde en un tiempo aceptable, también después del MFA? |
| G2. Lo que se afirma está demostrado | Q4 | ¿Cada requisito crítico está respaldado por evidencia en la versión evaluada? |
| | Q8 | ¿Los controles de seguridad están verificados, no solo implementados? |
| G3. El proceso de construcción controla la calidad | Q5 | ¿Detectamos los defectos antes de la línea base? |
| | Q6 | ¿El módulo hecho con Cleanroom tiene menos defectos que el resto? |
| | Q9 | ¿Cuánto confiamos en lo que generan los agentes de IA? |
| G4. El cambio impuesto quedó controlado | Q7 | ¿El cambio de emergencia (MFA) rompió algo que ya funcionaba? |

## 3. Métricas

| ID | Pregunta | Nombre | Fórmula | Unidad | Fuente de datos | Umbral oficial (`ACT-003`) | Interpretación y decisión | Dueño | Se mide en |
|---|---|---|---|---|---|---|---|---|---|
| MET-001 | Q1 | Disponibilidad del proceso crítico (`PN-05`) | `A = (T_operativo / T_total) × 100` (`= MTTF / (MTTF + MTTR) × 100`) | `%` | Monitor `GET /health` (`1 s`) + registro de inyección de fallos (`CI-301`) | `>= 98.0 %` en ventana controlada de `60 min` (`<= 72 s` de indisponibilidad acumulada, `RNF-201`) | Por debajo del 98.0 % no se aprueba la línea base. En `v1.1.0` el MFA no debe bajarla por debajo del umbral (§7). | Germán | `v1.0.0` y `v1.1.0` |
| MET-002 | Q2 | `MTTF` | `Σ tiempo operativo entre fallos / n.º de fallos` | `min` | Logs JSON API + monitor `/health` (`CI-301`) | `>= 60 min` en operación nominal (`RNF-203`) | Muestra qué tan seguido falla el componente; el más frecuente se prioriza. | Germán | `v1.0.0` y `v1.1.0` |
| MET-003 | Q2 | `MTTR` | `Σ tiempo de recuperación / n.º de fallos` | `min` | Logs de inyección controlada (`CI-301`, `TC-101`/`TC-102`) | `<= 1 min` (`60 s`, `RNF-202`) | Si supera 60 s, se optimiza el procedimiento de recuperación/healthcheck antes de aprobar. | Germán | `v1.0.0` y `v1.1.0` |
| MET-004 | Q2 | `MTBF` | `MTTF + MTTR` | `min` | Derivado de `MET-002` y `MET-003` (`CI-704`) | `>= 61 min` proyectado (`RNF-203`) | Se reporta junto con `MET-001`, nunca como único indicador. | Germán | `v1.0.0` y `v1.1.0` |
| MET-005 | Q3 | Tiempo de respuesta `p95` de `POST /doses/{doseId}/administer` | Percentil 95 de latencia HTTP bajo carga definida | `ms` | Prueba de carga `k6` (`CI-702`, `20 VUs`, `2 min`) sobre la versión medida | `p95 <= 500 ms` (`p99 <= 1000 ms`, tasa de error `< 1 %`, `RNF-204`) | Si sube con el MFA por encima de 500 ms, el `RFC-001` analiza optimización o mitigación antes de cerrar `v1.1.0`. | Germán | `v1.0.0` y `v1.1.0` |
| MET-006 | Q4 | Cobertura de evidencia de requisitos críticos | `n.º requisitos críticos "Demostrado" / n.º requisitos críticos × 100` | `%` | Matriz maestra (`CI-902`) | `100 %` para dictamen favorable | Menos de 100 %: el dictamen lista qué requisito no está demostrado y por qué. | Terry | `v1.0.0` y `v1.1.0` |
| MET-007 | Q5 | Eficiencia de eliminación de defectos (`DRE`) | `DEF eliminados antes de v1.0.0 / (eliminados antes + encontrados después) × 100` | `%` | Issues con etiqueta `defecto` (versión de origen y detección) + `CI-811` | `>= 85 %` antes de `v1.0.0` | Si DRE < 85 %, se refuerzan las revisiones/pruebas de la actividad donde se inyectaron defectos. | Terry | `v1.1.0` |
| MET-008 | Q5 | Defectos críticos escapados a la línea base | `n.º de DEF críticos detectados tras v1.0.0 con origen en v1.0.0` | `defectos` | Issues `defecto` con versión de origen | `0` (regla del equipo) | Uno o más: se revisa la auditoría de esa línea base y se registra `ERR`/`LEC`. | Terry | `v1.1.0` |
| MET-009 | Q6 | Densidad de defectos: módulo Cleanroom frente al resto | `DEF del módulo / KLOC del módulo` vs. `DEF del resto / KLOC del resto` | `DEF/KLOC` | Issues `defecto` + conteo de líneas con `cloc` (`ACT-002`) | Sin umbral (métrica comparativa) | Evidencia cuantitativa del enfoque Cleanroom (`administrations`) frente a detección-corrección. | Terry con Juan | `v1.0.0` |
| MET-010 | Q7 | Éxito de la regresión tras el MFA | `casos de regresión que pasan en v1.1.0 / casos ejecutados × 100` | `%` | Registro de ejecuciones (`CI-703`) | `100 %` | Menos de 100 %: el `RFC-001` no se cierra ni se crea `v1.1.0`. | Terry | `v1.1.0` |
| MET-011 | Q8 | Controles de seguridad verificados | `CTL de riesgos altos con prueba pasada / CTL de riesgos altos vigentes × 100` | `%` | Matriz de seguridad (`CI-203`) + ejecuciones (`CI-703`) | `100 %` de los riesgos altos (**criterio oficial:** `P × I >= 12` o impacto clínico `I = 5`; actualmente `RSK-001..RSK-015`) | Un control sin prueba verificada se reporta como riesgo residual en el dictamen. | Neyls | `v1.0.0` y `v1.1.0` |
| MET-012 | Q9 | Errores de origen agente | `ERR con origen "agente" / ERR totales × 100` | `%` | Registro de errores y lecciones (`CI-811`) | Sin umbral (orienta reglas de prompt) | Si crece, se agregan reglas concretas a `AGENTS.md` y a las plantillas de prompt. | Terry | `v1.0.0` y `v1.1.0` |

## 4. Resultados

| ID | `v1.0.0` | `v1.1.0` | Variación | Evidencia |
|---|---|---|---|---|
| MET-001 a MET-012 | Sin dato | Sin dato | Sin dato | Sin dato |

Los resultados se registran con su evidencia `EVI-MET-NNN` y la hoja de cálculo exportada; el cálculo automático lo ejecuta `scripts/metricas/` (`CI-704`).
