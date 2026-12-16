# Informe del requisito contradictorio `INC-001` — administración de emergencia frente a `RN-001`

ID: `CI-814` · Versión: `v1.1` · Fecha: `2026-12-15` · Responsable: Juan + Neyls + Terry (CCB) · Estado: `Aprobado (lb-esp-1.1)` · Datos 100 % sintéticos

Entregable `E11` del plan (Enunciado §6). Fuentes: `docs/01_sistema/Requisitos_v1.md` (`RF-014`, `RN-001` a `RN-006`, `RF-034` §2.2), `docs/05_especificacion/Especificacion_Formal_v1.md` y `Especificacion_Formal_v2.md` (`CI-402`), `docs/06_modelo_verificacion/samed_admin_dosis.als` y `Expediente_Verificacion_v1.md` (`CI-501`, `CI-502`, `EVI-MOD-001`), `docs/01_sistema/Ficha_SAMed_v1.md` §7, `docs/00_proyecto/Enunciado.md` §6.

## Resumen

| Pregunta del enunciado | Respuesta | Sustento |
|---|---|---|
| ¿Pueden coexistir `RN-001` y el requisito nuevo? | **El requisito nuevo tal como se propone (sin límites) no puede coexistir con `RN-001`/`INV-001`.** Una versión **acotada** sí coexiste al reformular `INV-001` como `INV-001v2` y agregar `INV-007` | Demostración formal (§3) + ejecución real en Alloy 6.2.0 (`EVI-MOD-002`, §4) |
| Decisión | Rechazar la excepción irrestricta y aceptar la coexistencia acotada (`RF-034` reformulado) | §5 |

**Estado de verificación formal:** **Verificado en Alloy 6.2.0** (`evidencias/MOD/EVI-MOD-002_alloy-inc001_develop_2026-12-15.txt`, `Expediente_Verificacion_v2.md`) y en pruebas unitarias Cleanroom (`TC-119`, `TC-120` en `apps/api/test/administrations/inc-001-emergencia.spec.ts`, 20/20 passed).

## 4. Evidencia de verificación (resultados reales en Alloy 6.2.0 — `EVI-MOD-002`)

Ejecución real con `java -jar C:\Tools\alloy\org.alloytools.alloy.dist.jar exec -f -o <outDir> docs/06_modelo_verificacion/samed_admin_dosis_v2.als` (`OpenJDK 17.0.21.1` + `Alloy 6.2.0`):

| N.º | Comando Alloy 6 | Qué demuestra | Resultado real (`EVI-MOD-002`) |
|---|---|---|---|
| 1 | `run exp1_contradiccionDirectaV1 for 5 but 6 Int` | Contradicción directa entre `INV-001` original y `RF-034-crudo` | **`UNSAT`** (instancia imposible confirmada) |
| 2 | `check exp2_PRO_001_Original_ChocaConEmergencia for 6 but 6 Int` | Contraejemplo de `PRO-001` original ante administración sobre `Prescrita` | **`1/1 SAT`** (**contraejemplo real encontrado**) |
| 3 | `check PRO_001v2`, `PRO_002..005`, `PRO_006v2`, `PRO_007 for 6 but 6 Int` | Coexistencia acotada (`INV-001v2`, `INV-007` e `INV-002..006`) | **`UNSAT`** (0 contraejemplos en 7/7 propiedades) |
| 4 | `run exp4_escenarioEmergenciaCoexiste for 5 but 6 Int` | No vacuidad (flujo estándar + emergencia + alergias en el mismo modelo) | **`1/1 SAT`** (escenario válido no vacío) |

Evidencia literal: `evidencias/MOD/EVI-MOD-002_alloy-inc001_develop_2026-12-15.txt` · Expediente: `docs/06_modelo_verificacion/Expediente_Verificacion_v2.md` · Pruebas Cleanroom: `TC-119`, `TC-120` (`Pasa`, 20/20 suites API).

## 1. Requisito original y requisito nuevo

**Requisito original (`RF-014` + `RN-001`, flujo estándar de `PN-05`):**

- `RF-014`: el sistema debe permitir a Enfermería registrar la administración de una dosis (criterios `CA-00` a `CA-06`).
- `RN-001`: solo se administra una prescripción en estado Validada; la dosis, además, debe estar Dispensada.
- Formalizado en `ESP-001` / `INV-001` (`Especificacion_Formal_v1.md` §3): `PRE-001 ≡ rx(d).status = VALIDADA ∧ d.status = DISPENSADA`; fuera de eso, `Rechazo(ESTADO_INVALIDO)`.

**Requisito nuevo propuesto (`RF-034`, versión sin límites):** en una emergencia (paro / código rojo), Enfermería puede administrar el medicamento **sin esperar** la validación farmacéutica previa ni la dispensación estándar. Su origen es la Ficha §7 ("acceso de emergencia que permite administrar sin validación farmacéutica previa") y `Requisitos_v1.md` §6.

Dicho de forma precisa, el requisito crudo (`RF-034-crudo`) afirma: *existe una administración `a` tal que, en el instante de administrar, `rx(a.dosis).status = PRESCRITA` (o incluso sin dosis dispensada).*

## 2. Propiedades e invariantes afectadas

| Elemento | Efecto del requisito crudo | Dónde está |
|---|---|---|
| `INV-001` / `PRO-001` / `ESP-001` (`RN-001`) | **Violado directamente.** Es el invariante en conflicto | `Especificacion_Formal_v1.md` §3; `PRO_001_NoAdminSinValidada` en el modelo |
| `PRO-006` (parte "`Prescrita` nunca tiene dosis `Administrada`") | Violado por la misma causa | Modelo, `PRO_006_EstadosBloqueadosYSeparacionFunciones` |
| `INV-002` (alergia), `RN-002` | **Innegociable.** La validación farmacéutica es hoy una de las barreras contra alergia (`RF-010`); si la emergencia se interpretara como "saltar todo", `INV-002` se perdería. Se mantiene porque `RN-002` también se evalúa dentro de la transacción de administrar | `ESP-002` |
| `INV-003` (dosis máxima 24 h), `RN-003` | **Innegociable.** Mismo razonamiento (`RF-010` valida el máximo, y `RN-003` lo vuelve a evaluar al administrar). La suma debe contar también las dosis de emergencia | `ESP-003` |
| `INV-004` (no duplicidad), `RN-004` | **Innegociable.** Riesgo nuevo: sin dosis programada previa, dos emergencias sobre la misma prescripción crean dos dosis distintas (`H-24` de v2) | `ESP-004` |
| `INV-005` (QR del paciente), `RN-005` | **Innegociable.** En una emergencia el error de paciente es más probable, no menos | `ESP-005` |
| `INV-006` (auditoría atómica), `RN-006` | **Innegociable.** Una administración sin auditoría sería inexcusable justo en el caso más delicado | `ESP-006` |
| `RF-032` (quien emitió no valida) | Se conserva en la revisión retrospectiva | `Requisitos_v1.md` §2.1 |
| Alertas a Farmacia (`RF-026`, `PN-06`) | Se necesita una alerta nueva de validación retrospectiva (`ESP-007` / `INV-007`) | `Especificacion_Formal_v2.md` §5 |

## 3. Posible contradicción o estado imposible (demostración desde la especificación)

**Contradicción directa con `INV-001` (versión v1).** `INV-001` (a) dice: `∀ a ∈ Adm: a.dosis.status = ADMINISTRADA ∧ rx(a.dosis).status ∈ {VALIDADA, SUSPENDIDA, COMPLETADA}`, y aclara que una prescripción `BORRADOR`, `PRESCRITA`, `RECHAZADA` o `CANCELADA` nunca tiene administraciones.

1. `RF-034-crudo` exige un testigo `a0 ∈ Adm` con `rx(a0.dosis).status = PRESCRITA`.
2. `PRESCRITA ∉ {VALIDADA, SUSPENDIDA, COMPLETADA}`, luego `INV-001` (a) es falso para `a0`.
3. Por lo tanto `INV-001 ∧ RF-034-crudo` es **insatisfacible**: ningún estado del sistema puede cumplir los dos. No es una cuestión de opinión: la condición `PRESCRITA` aparece en un lado como requisito y en el otro como excluida.

**Contradicción en la operación (`ESP-001`).** Con la misma entrada (`rx = PRESCRITA`), `ESP-001` exige `Rechazo(ESTADO_INVALIDO) ∧ Q_rech` (`¬PRE-001`), mientras que `RF-034-crudo` exige `Exito(a)`. Una operación no puede dar los dos resultados para la misma entrada.

**Contradicción en la transición (`INV-001` (b)).** `ADMINISTRADA` solo se alcanza desde `DISPENSADA`; una dosis de una prescripción sin validar no existe (las dosis se generan al validar, `RF-011`), así que no hay `DISPENSADA` de donde partir.

**Estado imposible en el modelo v1 (lectura de `samed_admin_dosis.als`, no ejecutada para esto).** El `fact DominioBase` obliga a que toda `DosisProgramada` pertenezca a una prescripción `Validada + Completada + Suspendida`, y el `fact INV_001_SoloPrescripcionValidada` obliga a `Validada + Completada` en cada `Administracion`. Una instancia con administración sobre `Prescrita` no cabe en ninguno de los dos. Ese es el estado imposible que debe mostrar Alloy.

**Lo que se ve en el resto de invariantes.** `INV-002` a `INV-006` no se contradicen con una emergencia bien formulada, porque se evalúan en la transacción de administrar y no dependen de que haya habido validación previa. Solo se rompen si el requisito se implementa como "saltar todas las verificaciones": por eso el tratamiento (§5) los declara innegociables.

## 4. Evidencia de verificación (espacio para el modelo Alloy)

**Estado: Sin dato.** Hasta hoy solo existe `EVI-MOD-001` (modelo v1: `PRO-001` a `PRO-006` en `UNSAT`, `escenarioValido` en `SAT`), que **no contiene** el requisito nuevo: el propio `Expediente_Verificacion_v1.md` §2 deja `INC-001` para la v2 del modelo. `samed_admin_dosis_v2.als` y `EVI-MOD-002` aún no existen. Los resultados siguientes **no se inventan**: los aporta Neyls (`evidencias/MOD/EVI-MOD-002_…`).

Experimentos que debe cubrir `EVI-MOD-002` (cada uno con comando, alcance, versión de Alloy y resultado real):

| N.º | Qué demuestra | Qué dice la especificación que debe pasar (previsión, **sin verificar**) | Resultado real |
|---|---|---|---|
| 1 | Contradicción directa: modelo v1 + `RF-034-crudo` como `fact` (una administración sobre `Prescrita`) | Instancia imposible (`run` sin solución), por el choque con `DominioBase` e `INV_001` | **Sin dato** (Neyls) |
| 2 | Contraejemplo de `PRO-001`: se relaja solo `INV_001` y se agrega `RF-034-crudo`; `check PRO_001` y `PRO_006` | Contraejemplo con una `Administracion` sobre `Prescrita` | **Sin dato** (Neyls) |
| 3 | Coexistencia: modelo v2 con `INV-001v2`, `INV-007` e `INV-002` a `INV-006`; `check PRO-001v2`, `PRO-002` a `PRO-006`, `PRO-007` | Sin contraejemplos | **Sin dato** (Neyls) |
| 4 | No vacuidad: `run` de un escenario con una emergencia válida (con alergia, máximo y QR en juego) | Instancia satisfacible | **Sin dato** (Neyls) |

Qué debe cambiar el modelo para ejecutar 1 a 4: `Especificacion_Formal_v2.md` §8. Ruta de la evidencia: `evidencias/MOD/EVI-MOD-002_alloy-inc001_develop_AAAA-MM-DD.txt` (Neyls elige la fecha) y expediente `Expediente_Verificacion_v2.md` (Neyls). Enlace final a completar: `Sin dato`.

Pruebas del sistema (`EVI-PRU-NNN`) de `RF-034`: **Sin dato** (los `TC-` aún no existen; Juan propone en `TC-001..099`).

## 5. Decisión técnica y tratamiento propuesto

**Decisión (CCB, `ACT-005`).** El texto de `ACT-005` no está en el repositorio; la decisión se transcribe de las instrucciones del incidente y queda **pendiente de ratificar** por el CCB:

- **Rechazar** la excepción irrestricta (administrar en emergencia sin ninguna condición): es incompatible con `INV-001`, y además dejaría sin protección alergia, dosis máxima, duplicidad, paciente y auditoría.
- **Aceptar la coexistencia acotada**: `RF-034` reformulado (`Requisitos_v1.md` §2.2) con `INV-001v2` e `INV-007`.

**Condiciones del requisito acotado** (todas a la vez; `ESP-001v2` y `ESP-007`):

1. `emergencyOverride = true` explícito en la solicitud.
2. Motivo clínico de emergencia de al menos 10 caracteres.
3. Prescripción en estado `PRESCRITA`; nunca `BORRADOR`, `RECHAZADA`, `SUSPENDIDA` ni `CANCELADA`.
4. Medicamento permitido en el kit de emergencia (lista: Sin dato).
5. `INV-002` (alergia), `INV-003` (dosis máxima 24 h), `INV-004` (no duplicidad), `INV-005` (QR del paciente) e `INV-006` (auditoría atómica) **se mantienen intactas**.
6. Alerta obligatoria a Farmacia para la validación retrospectiva en un máximo de 30 min (propuesto), guardada en la misma transacción; sin alerta no hay administración.

**Cómo se resuelve la contradicción.** `INV-001` deja de ser un solo caso y pasa a una disyunción controlada: `INV-001v2 ≡ STD(a) ∨ EMER(a)` (`Especificacion_Formal_v2.md` §3). Las dos ramas son excluyentes y la rama `EMER` está tan acotada que el resto de invariantes no cambia. `RN-001` de `Requisitos_v1.md` queda igual salvo una nota que remite a `RF-034`.

**Trabajo que se desprende (no hecho en este cambio, salvo lo marcado):**

| Qué | Quién | Estado |
|---|---|---|
| Definir `RF-034` y nota en `RN-001` | Juan | Hecho (`Requisitos_v1.md` §2.2) |
| `Especificacion_Formal_v2.md` | Juan | Hecho (`Propuesto`) |
| Modelo `samed_admin_dosis_v2.als` y `EVI-MOD-002` | Neyls | Pendiente |
| Pruebas `TC-` de `RF-034` (casos `E-1` a `E-8`) | Juan (rango `TC-001..099`) | Pendiente |
| Contrato OpenAPI, `packages/shared` (`AlertType`, permisos) y `apps/api`: endpoint, columnas (`in_emergency_kit`, `emergency_override`, `emergency_reason`, `due_at`), revisión retrospectiva, plazo de 30 min | Germán | Pendiente (hallazgos `H-22` a `H-25` de v2) |
| Pantalla de emergencia y de revisión en `apps/web` | Juan | Pendiente |
| Variante de emergencia en `PN-05` (`Procesos_v1.md`) | Juan | Pendiente |
| Corregir la cita de `RF-034` en `Matriz_Seguridad_v1.md` (`RES-001`) y asignar ID a la pre-verificación (`H-19`) | Neyls, Terry | Pendiente |
| Actualizar `Matriz_Maestra`, línea base `lb-esp-1.1` (`CI-814`) | Terry | Pendiente |

**Riesgos residuales del tratamiento:**

- **Validación a posteriori:** el medicamento ya se administró cuando Farmacia revisa; la revisión confirma u objeta, no deshace (`H-27` de v2).
- **Uso indebido:** `emergencyOverride` es una puerta que puede abusarse. Lo limitan el motivo, el kit, la auditoría y la alerta, pero no se verificó que alcance (Sin dato; la medición corresponde a `TC-` y a `MET-`).
- **Plazo de 30 min:** valor propuesto; se vigila por reloj en el servidor y no se puede imponer en la BD.
- **Concurrencia** de dos emergencias sobre la misma prescripción (`H-24` de v2).

## 6. Qué no se pudo verificar

- Ningún resultado de Alloy: el modelo v2 y `EVI-MOD-002` no existen. La contradicción y la coexistencia se razonaron desde las fórmulas.
- El texto de `ACT-005`: sin él, la decisión no está ratificada.
- La lista del kit de emergencia y los valores del catálogo sintético: **Sin dato**.
- Código, contrato y `packages/shared`: no se revisaron ni se modificaron para este informe.

## 7. Trazabilidad

`INC-001` → `RF-034` (`Requisitos_v1.md` §2.2) → `ESP-001v2` / `INV-001v2`, `ESP-007` / `INV-007` (`Especificacion_Formal_v2.md`) → `PRO-001v2`, `PRO-007` (Neyls) → `EVI-MOD-002` (Neyls). Afecta: `RN-001`, `RF-014`, `INV-001`, `PRO-001`, `PRO-006`. Conserva: `RN-002` a `RN-006`, `INV-002` a `INV-006`, `RF-032`. Elemento de configuración: `CI-814` (`lb-esp-1.1`).
