# Informe de confiabilidad, inyección de fallos y carga — SAMed `v1.0.0`

ID: `CI-302` · Versión evaluada: `v1.0.0` (candidato en `develop`) · Fecha: `2026-12-16` · Responsable: `Germán` · Datos 100 % sintéticos

---

## 1. Pruebas de inyección de fallos (`TC-101..108` / `FAL-001..008`)

Archivo: `apps/api/test/reliability/fault-injection.spec.ts` · Ejecución: `npm test` (7 suites, **25/25 passed**, `0` fallos).

| Caso | Escenario | Resultado real | Estado |
|---|---|---|---|
| `TC-101` / `TC-102` | `FAL-001/002`: doble envío y reintento tras caída (`RN-004`, `RNF-013`) | 1.º intento `201`, reintento `409 Conflict`, `0` duplicados | **Pasa** |
| `TC-103` | `FAL-003`: caída/timeout del servicio externo de interacciones (`RF-029`) | Degrada con `available=false`, `warning="interacciones no verificadas"` en `< 3 s` | **Pasa** |
| `TC-104` / `TC-106` | `FAL-004/006`: colisión física concurrente `P2002` (`UNIQUE`) | Traducida a `409 Conflict` controlado (nunca `500`) | **Pasa** |
| `TC-105` | `FAL-005`: fallo de escritura en `audit_logs` (`RN-006`) | Rollback completo (`0` administraciones), `500 AUDIT_WRITE_FAILED` | **Pasa** |
| `TC-107` / `TC-108` | `FAL-007/008`: caída de PostgreSQL en `/health` y recuperación (`RF-037`) | `503 degraded` con BD caída; `200 ok` al recuperar conectividad | **Pasa** |

---

## 2. Prueba de carga real con `grafana/k6` (`MET-005`, `MET-006`)

- **Script:** `scripts/carga/k6_samed.js` (`20 VUs`, `30 s`, endpoints `/auth/login`, `/health`, `/doses/pending`, `/alerts` contra `apps/api` + PostgreSQL 16 reales).
- **Evidencia literal:** `evidencias/CAR/EVI-CAR-001_k6-carga_v1.0.0_2026-12-16.txt` · Resumen JSON: `evidencias/MET/v1.0.0/k6_summary.json`.

| Métrica | Umbral (`ACT-003`) | Valor medido real | Cumple |
|---|---|---|---|
| Total peticiones HTTP | — | `7,879` (`259.6 req/s`) | — |
| Checks exitosos (`200 OK`) | `100 %` | `100.00 %` (`7879/7879`) | **Sí** |
| **`MET-005`** Latencia `p95` | `<= 500 ms` | **`23.62 ms`** (`avg = 9.67 ms`, `max = 123.15 ms`) | **Sí** |
| **`MET-006`** Tasa de error HTTP | `< 1.0 %` | **`0.00 %`** (`0/7879`) | **Sí** |

---

## 3. Sondeo real de disponibilidad `/health` (`MET-001..004`)

- **Script:** `scripts/carga/probe_health.py` → `evidencias/MET/v1.0.0/health_probes.csv` (`20` muestras a intervalo de `1 s` contra `http://127.0.0.1:3000/health`).
- **Resultado real:** `20/20` respuestas `HTTP 200 OK` (`100.0 %` de disponibilidad en la ventana de prueba, `0` incidentes).
- **Limitación declarada (transparencia):** la ventana ejecutada en ambiente local fue de `20 s` (y `30 s` en `k6` frente a la ventana nominal de `60 min` / `120 s` de `ACT-003`); los scripts `probe_health.py` y `k6_samed.js` aceptan parámetros `--count 720 --interval 5` y `DURATION=120s` para repetir con ventana extendida en producción/laboratorio.
