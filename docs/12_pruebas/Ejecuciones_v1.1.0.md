# Informe de ejecuciones de regresión, seguridad y carga — SAMed `v1.1.0` (tras `RFC-001` MFA)

- **ID:** `CI-708` · **Versión evaluada:** `v1.1.0` (rama `rfc/RFC-001-mfa`) · **Fecha:** 2026-12-16
- **Responsables:** Germán Ordoñez (Regresión API / Carga `k6` / Disponibilidad), Juan Paladines (Regresión Web), Neyls Merchán (Seguridad MFA / Móvil / Alloy v3)
- **Entorno:** Windows 11, Node.js 24, PostgreSQL 16 Docker (`127.0.0.1:5433`), OpenJDK 17 + Alloy 6.2.0, `grafana/k6` Docker.

---

## 1. Resumen de regresión completa (`MET-010 = 100.0 %`)

| Suite / Componente | Herramienta | Casos ejecutados | Resultado | Evidencia literal |
|---|---|---|---|---|
| Backend API (`apps/api`) — Regresión + MFA (`TC-215..224`) + Cleanroom `N=100` | Jest (`--runInBand`) | `10/10` suites · `40/40` tests | **PASS (100 %)** | `evidencias/PRU/EVI-PRU-002_regresion-v1.1.0_2026-12-16.txt`, `evidencias/SEG/EVI-SEG-002_mfa-rfc001_v1.1.0_2026-12-16.txt` |
| Frontend Web (`apps/web`) — Regresión (`TC-001..030`) + Step-up MFA | Vitest + `tsc` + Vite | `4/4` suites · `37/37` tests + build OK | **PASS (100 %)** | `evidencias/PRU/EVI-PRU-002_regresion-v1.1.0_2026-12-16.txt` |
| App Móvil (`apps/mobile`) — Guardias offline, inactividad y MFA step-up | Jest + `tsc --noEmit` | `1/1` suite · `3/3` tests | **PASS (100 %)** | `evidencias/PRU/EVI-PRU-002_regresion-v1.1.0_2026-12-16.txt` |
| Modelo formal Alloy 6 v3 (`samed_admin_dosis_v3.als`) | Alloy 6.2.0 CLI | `8/8` `check` `UNSAT` + `exp5` `UNSAT` + `exp6` `SAT` | **PASS (10/10)** | `evidencias/MOD/EVI-MOD-003_alloy-rfc001_v1.1.0_2026-12-16.txt` |
| Scripts de métricas (`scripts/metricas`) | `python -m unittest` | `2/2` tests | **PASS (100 %)** | Salida verificada en ejecución local |

---

## 2. Verificación HTTP en vivo contra PostgreSQL 16 real (`RFC-001`)

Sobre `apps/api` (`v1.1.0`) conectada a `samed-postgres` (`127.0.0.1:5433`) tras aplicar migración `20261216220000_add_mfa_rfc001` y seed:

1. `POST /auth/login` (`admin.samed`) → `200 OK`, emite JWT sin *step-up* activo (equivalente a sesión existente `v1.0.0`).
2. `GET /users` con ese JWT sin MFA → **`200 OK`** (`5` usuarios devueltos) → **compatibilidad de sesiones confirmada**.
3. `POST /users` (operación crítica) con el mismo JWT sin MFA → **`403 Forbidden`** (`MFA_REQUIRED`) **sin revocar la sesión**.
4. `POST /auth/mfa/verify` con TOTP RFC 6238 válido usando el mismo JWT → **`200 OK`** (`stepUpActive: true`, `method: "TOTP"`).
5. `GET /auth/mfa/status` → **`200 OK`** (`stepUpActive: true`, `backupCodesRemaining: 5`).

---

## 3. Carga (`grafana/k6`) y disponibilidad (`probe_health.py`) tras MFA

| Indicador | `v1.0.0` (antes) | `v1.1.0` (después de MFA) | Umbral | Cumple |
|---|---|---|---|---|
| Disponibilidad `GET /health` (`20` muestras) | `100.0 %` (`20/20`) | **`100.0 %` (`20/20`)** | `>= 98.0 %` | **Sí** |
| `k6` Requests (`20 VUs`, `30 s`) | `7,879` | **`7,444`** (`245.37 req/s`) | — | Sí |
| `k6` `p95` latencia (`MET-005`) | `23.62 ms` | **`29.30 ms`** | `<= 500 ms` | **Sí** |
| `k6` Tasa de error (`MET-006`) | `0.00 %` (`0/7,879`) | **`0.00 %` (`0/7,444`)** | `< 1.0 %` | **Sí** |
| `k6` Checks exitosos | `100.00 %` | **`100.00 %` (`7,444/7,444`)** | `100 %` | **Sí** |

**Conclusión:** La incorporación de MFA *step-up* TOTP local no degrada la disponibilidad (`100.0 %`) ni la confiabilidad (`0.00 %` errores) y mantiene `p95 = 29.30 ms` (>17× por debajo del umbral de `500 ms`).
