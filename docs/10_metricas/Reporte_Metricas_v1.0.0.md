# Reporte de métricas SAMed — Versión `v1.0.0`

| ID | Valor | Unidad | Umbral | Cumple |
|---|---|---|---|---|
| `MET-001` | `100.0` | % | >= 98.0 | Sí |
| `MET-002` | `0.33` | min | >= 60.0 | No |
| `MET-003` | `0.0` | s | <= 60.0 | Sí |
| `MET-004` | `0.33` | min | >= 61.0 | No |
| `MET-005` | `23.62` | ms | <= 500 | Sí |
| `MET-006` | `0.0` | % | < 1.0 | Sí |
| `MET-007` | `100.0` | % | >= 85.0 | Sí |
| `MET-008` | `0` | defectos | == 0 | Sí |
| `MET-009` | `{'cleanroom_def_kloc': 0.0, 'rest_def_kloc': 0.23}` | DEF/KLOC | cleanroom <= rest | Sí |
| `MET-010` | `100.0` | % | == 100.0 | Sí |
| `MET-011` | `0` | riesgos | == 0 | Sí |
| `MET-012` | `100.0` | % | == 100.0 | Sí |

> **Nota metodológica sobre `MET-002` (MTTF) y `MET-004` (MTBF):** El sondeo real ejecutado (`evidencias/MET/v1.0.0/health_probes.csv`) cubrió una ventana de observación local de `20 s` (`20/20` respuestas `HTTP 200 OK`, `0` fallos). Al no inventar muestras fuera del tiempo observado, el script reporta el tiempo observado censurado a la derecha (`0.33 min`). Para certificar el umbral nominal de `60 min` / `61 min` en producción/laboratorio, ejecutar `python scripts/carga/probe_health.py --count 720 --interval 5`.

