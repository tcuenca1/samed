# Revisión de conformidad — Seguridad, Modelo Formal y Móvil (Hito H8)

- **Responsable:** Neyls Merchán (`@TheBat849`) · **Fecha:** 2026-12-16
- **Artefactos auditados:** `docs/11_matrices/Matriz_Maestra_v1.xlsx` (`CI-902`), `docs/02_seguridad/Matriz_Seguridad_v2.md` (`CI-203`), `docs/06_modelo_verificacion/samed_admin_dosis_v3.als` (`CI-501`), `docs/13_certificacion/Informe_Certificacion_v1.md` (`CI-903`).

## 1. Filas verificadas (conformes al 100 %)

| Bloque auditado | IDs revisados | Evidencias verificadas | Estado |
|---|---|---|---|
| Riesgos y controles de seguridad | `RSK-001..RSK-018` → `CTL-001..CTL-018` (`MET-011 = 0` abiertos) | `EVI-SEG-001` (`12/12`), `EVI-SEG-002` (`TC-215..224`, `8/8`) | **Conforme** |
| Modelo formal Alloy 6 v3 | `PRO-001v2..PRO-008`, `exp5`, `exp6` | `EVI-MOD-001`, `EVI-MOD-002`, `EVI-MOD-003` (`8/8 UNSAT`, `exp6 SAT`) | **Conforme** |
| App Móvil Android (`CI-603`) | `RF-031`, `RF-038`, `RNF-010`, `RNF-015`, `RNF-111` | `EVI-ENT-002`, `EVI-ENT-003`, `EVI-ENT-004`, `EVI-PRU-002` (`3/3` Jest) | **Conforme** |

## 2. Consistencia de IDs y riesgos residuales

- Se alineó la referencia `RF-038` (MFA `RFC-001`, corregida por `ERR-008`) en `Matriz_Seguridad_v2.md`.
- Se confirman y suscriben los riesgos residuales declarados en `Informe_Certificacion_v1.md` §4 (ventana *step-up* MFA de 15 min mitigada por cierre de inactividad 5 min `RNF-111` y reemplazo de secretos sintéticos antes de producción clínica).
