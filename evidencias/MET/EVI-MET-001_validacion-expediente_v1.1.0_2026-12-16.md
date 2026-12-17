# EVI-MET-001 — Validación automática del expediente SAMed (`v1.1.0` / Hito H8)

- **Fecha:** 2026-12-16
- **Herramienta:** `python scripts/validar_expediente.py` (`CI-709`)
- **Requisitos totales auditados:** `78` (`49` críticos)
- **Evidencias válidas verificadas en disco:** `16`
- **Huecos críticos bloqueantes:** `0`
- **Requisitos demostrados con observación documentada:** `4`
- **Resultado global:** `PASS (0 huecos bloqueantes)`

## Observaciones documentadas (sin maquillar)

- `RNF-005` [demostrado_con_observacion]: Ventana real de laboratorio 20 s (20/20 OK, 0 fallos -> 0.33 min censurado a la derecha; requiere corrida 61 min en produccion) (Juan)
- `RNF-007` [demostrado_con_observacion]: Formularios y flujos verificados en Vitest (37/37), pero falta prueba de usabilidad con 5 participantes reales (<= 2 min) segun Revision_Filas_Juan_H8.md (Juan)
- `RNF-008` [demostrado_con_observacion]: Verificado en Chrome headless (1366x768 y 360x800); falta verificacion en Firefox segun Revision_Filas_Juan_H8.md (Juan)
- `RNF-203` [demostrado_con_observacion]: Ventana real de laboratorio 20 s (20/20 OK, 0 fallos -> 0.33 min censurado a la derecha; requiere corrida 61 min en produccion) (Germán)
