# Comparación cuantitativa de métricas — `v1.0.0` (LB-1) vs `v1.1.0` (LB-2 tras `RFC-001` MFA)

- **ID:** `CI-904` · **Fecha:** 2026-12-16 · **Responsable:** Terry Cuenca
- **Fuentes verificadas:** `evidencias/MET/v1.0.0/resumen.json` y `evidencias/MET/v1.1.0/resumen.json` (generados por `scripts/metricas/calcular_metricas.py`).

| ID | Métrica | `v1.0.0` (antes) | `v1.1.0` (después) | Delta | Umbral | Veredicto |
|---|---|---|---|---|---|---|
| `MET-001` | Disponibilidad observada | `100.0 %` | **`100.0 %`** | `0.0 %` | `>= 98.0 %` | **Sin degradación (Cumple)** |
| `MET-002` | MTTF (ventana lab 20 s) | `0.33 min` | `0.33 min` | `0.0 min` | `>= 60.0 min` | Censurado a la derecha (0 fallos en 20 s)* |
| `MET-003` | MTTR | `0.0 s` | **`0.0 s`** | `0.0 s` | `<= 60.0 s` | **Cumple** |
| `MET-004` | MTBF (ventana lab 20 s) | `0.33 min` | `0.33 min` | `0.0 min` | `>= 61.0 min` | Censurado a la derecha (0 fallos en 20 s)* |
| `MET-005` | Latencia `p95` bajo carga (`k6`) | `23.62 ms` | **`29.30 ms`** | `+5.68 ms` | `<= 500 ms` | **Cumple (>17× margen)** |
| `MET-006` | Tasa de error bajo carga (`k6`) | `0.0 %` | **`0.0 %`** | `0.0 %` | `< 1.0 %` | **Sin degradación (Cumple)** |
| `MET-007` | DRE (eficiencia remoción defectos) | `100.0 %` | **`100.0 %`** | `0.0 %` | `>= 85.0 %` | **Cumple** |
| `MET-008` | Defectos críticos escapados | `0` | **`0`** | `0` | `== 0` | **Cumple** |
| `MET-009` | Densidad defectos (`DEF/KLOC`) | Cleanroom `0.0` / Resto `0.23` (`401` / `4,300` LOC) | Cleanroom **`0.0`** / Resto **`0.20`** (`401` / `5,073` LOC) | Cleanroom intacto (`0` LOC cambiadas) | `cleanroom <= rest` | **Cumple** |
| `MET-010` | Regresión / certificación Cleanroom | `100.0 %` | **`100.0 %`** | `0.0 %` | `== 100.0 %` | **Cumple** |
| `MET-011` | Riesgos altos abiertos sin control | `0` | **`0`** (18/18 cubiertos, incl. `RSK-016..018`) | `0` | `== 0` | **Cumple** |
| `MET-012` | Trazabilidad de requisitos críticos | `100.0 %` (`38/38`) | **`100.0 %` (`39/39`)** | `+1` req (`RF-037`) | `== 100.0 %` | **Cumple** |

*\*Nota metodológica:* Al igual que en `v1.0.0`, el sondeo real en laboratorio (`evidencias/MET/v1.1.0/health_probes.csv`) cubrió 20 s (`20/20` HTTP 200, `0` fallos); no se inventan muestras fuera del intervalo medido.

## Interpretación de ingeniería

1. **Disponibilidad intacta (`MET-001 = 100.0 %`, `MET-006 = 0.0 %`):** Implementar TOTP RFC 6238 localmente (`node:crypto`) evitó dependencias externas de red (SMS/SMTP) y mantuvo 0 % de errores en `7,444` peticiones concurrentes.
2. **Impacto mínimo en latencia (`+5.68 ms` en `p95`, `29.30 ms` vs umbral `500 ms`):** La lectura de `mfa_verified_at` reutiliza la misma consulta de `refresh_tokens` ya existente en `JwtAuthGuard`.
3. **Aislamiento del módulo crítico Cleanroom (`401` LOC sin cambios):** El control MFA opera en la capa transversal `MfaGuard` (`@RequireMfa()`), dejando intactas las `401` LOC certificadas de `apps/api/src/administrations/cleanroom/`.
