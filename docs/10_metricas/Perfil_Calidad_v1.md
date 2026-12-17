# Perfil Cuantitativo de Calidad — SAMed (E13)

- **ID:** `CI-905` · **Versión:** v1 · **Fecha:** 2026-12-16 · **Dueño:** Terry Cuenca (`@tcuenca1`)
- **Alcance:** Comparación integral `v1.0.0` (LB-1, antes de `RFC-001`) vs `v1.1.0` (LB-2, después de `RFC-001` MFA).
- **Fuentes reproducibles:** `docs/10_metricas/Catalogo_Metricas_v1.md`, `scripts/metricas/calcular_metricas.py`, `evidencias/MET/v1.0.0/resumen.json`, `evidencias/MET/v1.1.0/resumen.json`, `evidencias/MET/EVI-MET-001_validacion-expediente_v1.1.0_2026-12-16.md`.

---

## 1. Preguntas de ingeniería (enfoque GQM) y veredicto cuantitativo

| Pregunta de ingeniería | Métricas asociadas | Evidencia base | Respuesta cuantitativa (`v1.1.0`) | Decisión de ingeniería |
|---|---|---|---|---|
| **P1:** ¿Permanece disponible y recuperable `PN-05` incluso tras incorporar MFA? | `MET-001`, `MET-002`, `MET-003`, `MET-004` | `health_probes.csv` (`v1.0.0`, `v1.1.0`), `TC-101..108` | `MET-001 = 100.0 %` (`20/20`), `MTTR = 0.0 s`; `MTTF/MTBF = 0.33 min` censurados en ventana lab de 20 s (`0` fallos) | Aprobar disponibilidad en laboratorio; exigir corrida continua de `>= 61 min` previa a producción clínica |
| **P2:** ¿Cumple el rendimiento bajo carga concurrente sin degradación tras `RFC-001`? | `MET-005`, `MET-006` | `EVI-CAR-001`, `EVI-CAR-002` (`grafana/k6`) | `p95`: `23.62 ms → 29.30 ms` (`<= 500 ms`, margen >17×); tasa error: `0.00 % → 0.00 %` (`7,444` reqs) | Confirmar que TOTP local (`node:crypto`) + lectura en `refresh_tokens` no degrada rendimiento |
| **P3:** ¿Demuestra Cleanroom menor densidad de defectos y 0 fallos críticos en `PN-05`? | `MET-007`, `MET-008`, `MET-009` | `EVI-PRU-301`, `cloc.json`, `defects.json` | `DRE = 100.0 %`, `0` defectos críticos escapados; Cleanroom `0.0 DEF/KLOC` (`401` LOC intactas) vs resto `0.20 DEF/KLOC` (`5,073` LOC) | Mantener el aislamiento de `apps/api/src/administrations/cleanroom/` y control transversal vía `MfaGuard` |
| **P4:** ¿El cambio de emergencia `RFC-001` rompió algún requisito previamente validado? | `MET-010` | `EVI-PRU-002`, `EVI-MOD-003` | `MET-010 = 100.0 %` (`80/80` tests automatizados + `8/8` `check` Alloy `UNSAT` + `100/100` Cleanroom) | Certificar 0 regresiones en `v1.1.0` |
| **P5:** ¿Todos los riesgos altos tienen control verificado y 100 % trazabilidad? | `MET-011`, `MET-012` | `EVI-SEG-001`, `EVI-SEG-002`, `EVI-ENT-002..004`, `EVI-MET-001` | `MET-011 = 0` riesgos altos abiertos (`18/18` cubiertos); `MET-012 = 100.0 %` (`78` requisitos, `49` críticos, `0` huecos bloqueantes) | Aprobar cierre de trazabilidad Hito H8 |

---

## 2. Tabla consolidada `MET-001..MET-012` (`v1.0.0` vs `v1.1.0`)

| ID | Indicador | Fórmula / Unidad | Umbral | `v1.0.0` | `v1.1.0` | Cumple |
|---|---|---|---|---|---|---|
| `MET-001` | Disponibilidad | `(tiempo_up / tiempo_total) × 100` (%) | `>= 98.0 %` | `100.0 %` | **`100.0 %`** | Sí |
| `MET-002` | MTTF | `tiempo_up / max(fallos, 1)` (min) | `>= 60.0 min` | `0.33 min`* | `0.33 min`* | Con observación* |
| `MET-003` | MTTR | `tiempo_down / fallos` (s) | `<= 60.0 s` | `0.0 s` | **`0.0 s`** | Sí |
| `MET-004` | MTBF | `MTTF + MTTR/60` (min) | `>= 61.0 min` | `0.33 min`* | `0.33 min`* | Con observación* |
| `MET-005` | Latencia `p95` carga | Percentil 95 `http_req_duration` (ms) | `<= 500 ms` | `23.62 ms` | **`29.30 ms`** | Sí |
| `MET-006` | Tasa de error carga | `(reqs_fallidas / total) × 100` (%) | `< 1.0 %` | `0.0 %` | **`0.0 %`** | Sí |
| `MET-007` | DRE | `def_antes / (def_antes + escapados) × 100` (%) | `>= 85.0 %` | `100.0 %` | **`100.0 %`** | Sí |
| `MET-008` | Defectos críticos escapados | Conteo en producción/post-release | `== 0` | `0` | **`0`** | Sí |
| `MET-009` | Densidad Cleanroom vs resto | `defectos / KLOC` (`DEF/KLOC`) | `cleanroom <= rest` | `0.0` vs `0.23` | **`0.0` vs `0.20`** | Sí |
| `MET-010` | Regresión / certificación | `(casos_ok / casos_totales) × 100` (%) | `== 100.0 %` | `100.0 %` | **`100.0 %`** | Sí |
| `MET-011` | Riesgos altos abiertos | Conteo `RSK` altos sin evidencia | `== 0` | `0` | **`0`** | Sí |
| `MET-012` | Cobertura trazabilidad | `(req_con_evidencia / req_criticos) × 100` (%) | `== 100.0 %` | `100.0 %` | **`100.0 %`** | Sí |

*\*Censura a la derecha:* `health_probes.csv` registra 20 muestras reales cada 1 s (`20/20` HTTP 200, `0` fallos). No se extrapolan datos fuera del tiempo medido.
