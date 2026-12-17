# Revisión de conformidad — Requisitos, Especificación Formal y pruebas Web (Hito H8)

- **Responsable:** Juan Sebastián Paladines (`@JuanPaladinesCoding`) · **Fecha:** 2026-12-16
- **Artefactos auditados:** `docs/11_matrices/Matriz_Maestra_v1.xlsx` (`CI-902`), `docs/01_sistema/Requisitos_v1.md` (`CI-102`), `docs/05_especificacion/Especificacion_Formal_v3.md` (`CI-402`), `apps/web/` (`CI-602`), `evidencias/Registro_Evidencias.md`.
- **Validador:** `python scripts/validar_expediente.py --check` → `0` huecos bloqueantes, `78` requisitos, `16` evidencias en disco (antes y después de este PR; este PR no toca la matriz).

## 1. Filas verificadas

| Bloque | IDs | Resultado de la revisión |
|---|---|---|
| Requisitos | `RF-001..RF-036` y `RF-038` presentes en la hoja `Matriz` con dueño y veredicto; `RN-001..RN-006` presentes | **Conforme** |
| Evidencias citadas | `EVI-PRU-001`, `EVI-PRU-002`, `EVI-PRU-301`, `EVI-MOD-001..003` existen en el Registro y en disco (`16/16`) | **Conforme** |
| Pruebas Web | `TC-001..030` (`EVI-PRU-001`: `34/34`) y regresión `v1.1.0` (`EVI-PRU-002`: `37/37` en Web, con las `3` de MFA) coinciden entre sí y con el código | **Conforme** |
| Especificación | `ESP-001v2..ESP-008`, `INV-001v2..INV-008` presentes en la `Matriz`; `INV-002..006` sin cambios | **Conforme** |

## 2. Ajustes hechos en este PR (archivos míos)

1. **`Especificacion_Formal_v3.md`:** citaba `RF-037` para la MFA en `4` lugares (cabecera, tabla §1, título y trazabilidad de `ESP-008`). `RF-037` es `GET /health`; la MFA de `RFC-001` es `RF-038` (`ERR-008`). Se cambió la cita y se dejó una nota de corrección. El contenido de `ESP-008` / `INV-008` no cambia.
2. **`Requisitos_v1.md`:**
   - `RF-038` estaba en la `Matriz` pero no en el catálogo. Se agregó su fila (MFA en las operaciones críticas, trazada a `RFC-001`, `ESP-008`, `RNF-113`).
   - §7.3 proponía `RF-038` como ID libre para la pre-verificación de `PN-05`. Ahora está ocupado: el siguiente libre es `RF-039`, a asignar por Terry.
3. **`apps/web/src/__tests__/mfa-stepup.test.tsx`:** el título de la prueba citaba `RF-037`; ahora `RF-038`. Solo cambia el texto; `npm test -- --run` sigue en `37/37`.

## 3. Observaciones para Terry (`Matriz_Maestra_v1.xlsx` y `Registro_Evidencias.md`; no los edité)

| # | Dónde | Observación | Propuesta |
|---|---|---|---|
| 1 | `Matriz`, filas `RNF-007` y `RNF-008` (veredicto `Demostrado`) | `RNF-007` exige `5` de `5` participantes en `≤ 2 min` y `RNF-008` exige Chrome **y** Firefox. No hay prueba con participantes ni con Firefox (`Informe_Pruebas_Funcionales_v1.0.0.md` §5: solo Chrome). | Cambiar a `Sin evidencia` / `Parcial` con la observación "falta prueba con participantes" y "falta Firefox", o aportar esa evidencia. |
| 2 | `Registro_Evidencias.md`, filas `EVI-MOD-003`, `EVI-SEG-002`, `EVI-ENT-004` | Siguen citando `RF-037` para la MFA. | Cambiar a `RF-038` (`ERR-008`). |
| 3 | Hoja `RF` | No tiene filas de `RF-034` ni de `RF-038`. | Agregarlas. |
| 4 | Hoja `ESP-INV` | No tiene `ESP-001v2` / `INV-001v2`. `ESP-001` e `INV-001` figuran `Vigente` en `lb-esp-1.0`, pero `INV-001` la reemplaza `INV-001v2`. | Agregar las filas v2 y marcar las v1 como reemplazadas. |
| 5 | Hojas `TC` y `EJ` | Están vacías (solo encabezado): `TC-001..030` no están registrados como IDs. | Registrarlos con dueño Juan y la evidencia `EVI-PRU-001` / `EVI-PRU-002`. |
| 6 | `Matriz`, filas `RN-002..RN-006` y `RF-014` | Citan `TC-021..TC-030`, que son pruebas del **cliente** Web. Lo que respalda `RN-002..006` en el servidor son `TC-301..312` y `EVI-MOD-*`. | Dejar `TC-301..312` como prueba principal y `TC-021..030` como complemento Web. |
| 7 | `Matriz`, filas `RF-006..RF-029` | Citan `TC-001..TC-030` en bloque. Esas pruebas tocan solo parte (`RF-018`, `RF-034`, `CA-00..06`, acceso por rol); lo demás lo respaldan `core.spec.ts` e `inc-1..3`. | Precisar por requisito o aclarar que son complementarias. |
| 8 | `Informe_INC-001_v1.md` y `Especificacion_Formal_v2.md` (`H-19`) | Proponen `RF-038` para la pre-verificación; ese texto es histórico (`lb-esp-1.1`) y quedó superado. | Dejarlo; vale la nota de `Requisitos_v1.md` §7.3. |

Ninguna de estas observaciones es un hueco bloqueante: `RNF-007`, `RNF-008` y las demás filas citadas no son críticas, y el validador no revisa las hojas `RF`, `ESP-INV`, `TC` ni `EJ`.

## 4. Qué no se pudo verificar

- **Firefox, teléfonos reales y pruebas con participantes** (`RNF-007`, `RNF-008`): no hay evidencia; ver observación 1.
- **E2E de la Web contra API viva:** no se hizo (`Informe_Pruebas_Funcionales_v1.0.0.md` §5).
- **Kit de emergencia** (`RF-034`, condición `E-5`): lista en `Sin dato`; plazo de `30` min y `10` caracteres del motivo siguen propuestos hasta que el CCB los ratifique (`ACT-005`).
- **`RNF-005`** sigue `demostrado_con_observacion`: ventana de laboratorio de `20` s, no de `61` min (`OBS-002`).

## 5. Conformidad

Conformidad **con reservas** sobre mis filas: los requisitos, las especificaciones y las pruebas Web citados existen y son coherentes entre sí, y corregí lo mío. Las reservas son las observaciones 1 a 7 de §3, que corresponden a la matriz de Terry, y §4.
