# Especificación formal v2 de los requisitos críticos de SAMed (incidente `INC-001`)

ID: `CI-402` · Versión: `v2` · Fecha: `2026-12-15` · Dueño: Juan · Estado: `Propuesto` · Datos 100 % sintéticos

Sustituye a `Especificacion_Formal_v1.md` (`lb-esp-1.0`, que no se modifica) en lo que cambia por `INC-001`: evoluciona `ESP-001`/`INV-001` a `ESP-001v2`/`INV-001v2`, agrega `ESP-007`/`INV-007` y deja `ESP-002` a `ESP-006` (`INV-002` a `INV-006`) **sin cambios**.

Fuentes: `docs/01_sistema/Requisitos_v1.md` (`CI-102`, `RF-014`, `RN-001` a `RN-006`, `RF-034` §2.2), `docs/05_especificacion/Especificacion_Formal_v1.md` (`CI-402` v1), `docs/01_sistema/Procesos_v1.md` (`PN-05`), `docs/01_sistema/Modelo_Datos_v1.md` (`CI-105`), `docs/06_modelo_verificacion/samed_admin_dosis.als` y `Expediente_Verificacion_v1.md` (`CI-501`, `CI-502`), `docs/00_proyecto/Enunciado.md` §6, `docs/09_cambios/INC-001/Informe_INC-001_v1.md`.

## 0. Alcance y límites de este documento

- Formaliza el requisito nuevo `RF-034` (administración de emergencia acotada) y su convivencia con `RN-001` a `RN-006`. Notación: lógica de predicados escrita en texto, como en v1.
- **No se corrió ningún modelo Alloy v2 ni ninguna prueba.** El modelo `samed_admin_dosis_v2.als` y la evidencia `EVI-MOD-002` aún no existen (los aporta Neyls). Cuando §9 habla de lo que "debería" pasar en Alloy es una **previsión sin verificar**, no un resultado. La contradicción se demuestra aquí a mano, desde las fórmulas (Informe `INC-001` §3); Alloy debe confirmarla.
- Los valores marcados "propuesto" (plazo de 30 min, conteo del motivo tras quitar espacios, nombres de acción y de tipo de alerta) esperan la decisión del CCB (`ACT-005`). El texto de `ACT-005` no está en el repositorio.
- La lista del kit de emergencia no existe: **Sin dato** (la aporta Juan con Germán). Toda columna de evidencia sigue en `Sin dato`.
- Los hallazgos nuevos usan etiquetas locales `H-19` en adelante (continúan `H-01` a `H-14` de la especificación v1 y `H-15` a `H-18` del expediente Cleanroom).
- El código (`apps/api`) no se revisó para este documento: se especifica el comportamiento exigido, no el implementado.

## 1. Qué cambia de v1 a v2

| Elemento | v1 | v2 | Cambio |
|---|---|---|---|
| `ESP-001` / `INV-001` (`RN-001`) | Solo flujo estándar: `VALIDADA ∧ DISPENSADA` | `ESP-001v2` / `INV-001v2`: flujo estándar **o** emergencia acotada (§3) | **Cambia** (disyunción controlada) |
| `ESP-002` / `INV-002` (`RN-002`, alergia) | §4 | §4 | Sin cambios |
| `ESP-003` / `INV-003` (`RN-003`, dosis máxima 24 h) | §4 | §4 | Sin cambios |
| `ESP-004` / `INV-004` (`RN-004`, unicidad) | §4 | §4 | Sin cambios |
| `ESP-005` / `INV-005` (`RN-005`, QR) | §4 | §4 | Sin cambios |
| `ESP-006` / `INV-006` (`RN-006`, auditoría atómica) | §4 | §4 | Sin cambios |
| `ESP-007` / `INV-007` (auditoría de emergencia y alerta retrospectiva) | No existía | §5 | **Nuevo** |
| Operaciones | `administrarDosis` | `administrarDosis` (igual) + `administrarEmergencia` + `revisarEmergencia` (§2) | Nuevas |
| Motivos de rechazo | 8 (v1 §2) | v1 + `EMERGENCIA_MOTIVO_INVALIDO`, `EMERGENCIA_MEDICAMENTO_NO_PERMITIDO` | Se agregan 2 |
| Funciones auxiliares | v1 §1 | v1 + `kit`, `emer`, `valido`, `Rev`, `al` (§1) | Se agregan |
| Estados de prescripción y dosis | v1 §1 | Los mismos | Sin cambios (la revisión retrospectiva no crea estados nuevos) |

## 2. Estados, funciones y operaciones

### 2.1 Estados y funciones

Los estados y funciones de v1 §1 (`rx`, `pac`, `med`, `ing`, `dosis`, `maxDia`, `qr`, `Alg`, `Adm`, `adm`, `acum`) se mantienen sin cambio. Se agregan:

- `kit(m)`: el medicamento `m` está en el kit de emergencia. Lista: **Sin dato**.
- `emer(a)`: la administración `a` se hizo por emergencia, es decir `a.emergency_override = true`. `motivoE(a)` es `a.emergency_reason`.
- `valido(r)`: `|trim(r)| ≥ 10` (cuenta de caracteres sin espacios de los extremos; propuesto, `H-26`).
- `estadoEn(p, τ)`: estado de la prescripción `p` en el instante `τ` (se lee del historial de auditoría).
- `Rev`: conjunto de revisiones retrospectivas. `rev(a)`: la revisión de `a`, si existe. `al(a)`: la alerta de emergencia de `a`.
- `plazo = 30 min` (propuesto, `ACT-005`).

### 2.2 Operaciones

```
administrarDosis(u, d, q, n) → Exito(a) | Rechazo(motivo)                 -- igual que v1 §2
administrarEmergencia(u, r, q, n, eo, er) → Exito(a) | Rechazo(motivo)    -- nueva (RF-034)
revisarEmergencia(u, a, decision, notas) → Exito | Rechazo(motivo)        -- nueva (validación retrospectiva)
```

- `administrarEmergencia`: `r` es la prescripción, `eo` es `emergencyOverride` (por omisión `false`) y `er` es `emergencyReason`. `t` lo lee el servidor dentro de la transacción, como en v1. La forma exacta en el contrato OpenAPI es **Sin dato** (`H-22`): decide Germán con Terry.
- `revisarEmergencia`: `decision ∈ { CONFIRMADA, OBJETADA }`. No modifica `a` ni `Adm`.
- Motivos nuevos: `EMERGENCIA_MOTIVO_INVALIDO`, `EMERGENCIA_MEDICAMENTO_NO_PERMITIDO`. El resto de motivos son los de v1.
- Todo el flujo de emergencia ocurre en una sola transacción con bloqueo de la fila de la prescripción `r` y de `(paciente, principio activo)` (`H-24`, `H-01`).

**Precondición común `P0`:** la de v1 (`u.rol = ENFERMERIA ∧ u.activo ∧ sesión vigente`) y que `r` exista. Para `revisarEmergencia`: `u.rol = FARMACEUTICO ∧ u.activo ∧ sesión vigente ∧ a existe ∧ u.id ≠ rx(a.dosis).prescribed_by_id` (`RF-032`).

**Orden propuesto de verificaciones de emergencia (`H-02`):** `P0` → estado de `r` → `eo` → `valido(er)` → `kit` → `RN-005` → `RN-002` → `RN-003` → escritura atómica (`RN-006` y `ESP-007`). Solo decide qué motivo se informa cuando fallan varias; todas dejan el estado intacto (`Q_rech` de v1 §2).

## 3. `ESP-001v2` / `INV-001v2` — Estado válido: flujo estándar o emergencia acotada (`RN-001`, `RF-034`)

- **Requisito y trazabilidad:** `RN-001`, `RF-014`, `RF-016`, `RF-034`, `CA-00`, `CA-01`, `INC-001`; `RSK-005`, `CTL-005`.
- **Precondición (disyunción controlada):**
  - Flujo estándar: `PRE-001 ≡ rx(d).status = VALIDADA ∧ d.status = DISPENSADA` (idéntica a v1).
  - Flujo de emergencia: `PRE-E ≡ r.status = PRESCRITA ∧ eo = true ∧ valido(er) ∧ kit(med(r))`.
  - `PRE-001v2 ≡ PRE-001 ∨ PRE-E`. Las dos ramas son **excluyentes**: `PRE-001` exige `VALIDADA` y `PRE-E` exige `PRESCRITA`; ninguna prescripción cumple ambas. Además, `PRE-E` solo se evalúa con `eo = true` y `PRE-001` no tiene `eo`.
  - Además de `PRE-E` se exigen, sin excepción, `PRE-002` a `PRE-006` de v1 (alergia, dosis máxima, unicidad, QR, auditoría) y `PRE-007` (§5).
- **Postcondición de éxito (estándar):** la de v1: `d'.status = ADMINISTRADA` y `a ∈ Adm'`.
- **Postcondición de éxito (emergencia), `Q_ok_E`:** en la misma transacción se crea una dosis `d_e` con `d_e.prescription = r`, `dosis(d_e) = r.dose_mg`, sin lote y con estado `ADMINISTRADA` (nace así: nunca es observable como `PROGRAMADA` ni `DISPENSADA`); se crea `a` con `a.scheduled_dose_id = d_e`, `a.patient_id = pac(r)`, `a.administered_by_id = u.id`, `a.dose_mg = dosis(d_e)`, `a.scanned_qr_code = q`, `a.administered_at = t`, `a.emergency_override = true`, `a.emergency_reason = er`, `a.audit_log_id = l.id`; y se crean `l` y la alerta (`ESP-007`). `r'.status = r.status` (**sigue `PRESCRITA`**: la validación del Farmacéutico sigue siendo necesaria para generar el resto de dosis, `H-21`).
- **Postcondición de rechazo:**
  - `¬PRE-001v2 ⇒ Rechazo(ESTADO_INVALIDO) ∧ Q_rech`. Esto incluye `r.status = PRESCRITA` con `eo = false` o ausente: **`RN-001` de v1 sigue rechazando** el intento sin emergencia.
  - `eo = true ∧ r.status ≠ PRESCRITA ⇒ Rechazo(ESTADO_INVALIDO) ∧ Q_rech`. Incluye `BORRADOR`, `RECHAZADA`, `SUSPENDIDA` y `CANCELADA` (también `VALIDADA` y `COMPLETADA`, que usan el flujo estándar).
  - `eo = true ∧ r.status = PRESCRITA ∧ ¬valido(er) ⇒ Rechazo(EMERGENCIA_MOTIVO_INVALIDO) ∧ Q_rech`.
  - `eo = true ∧ r.status = PRESCRITA ∧ valido(er) ∧ ¬kit(med(r)) ⇒ Rechazo(EMERGENCIA_MEDICAMENTO_NO_PERMITIDO) ∧ Q_rech`.
- **Invariante `INV-001v2`:** para toda `a ∈ Adm` vale `STD(a) ∨ EMER(a)`, con

  - `STD(a) ≡ ¬emer(a) ∧ a.dosis.status = ADMINISTRADA ∧ rx(a.dosis).status ∈ {VALIDADA, SUSPENDIDA, COMPLETADA}` (es la parte (a) de `INV-001` de v1).
  - `EMER(a) ≡ emer(a) ∧ a.dosis.status = ADMINISTRADA ∧ estadoEn(rx(a.dosis), a.administered_at) = PRESCRITA ∧ valido(motivoE(a)) ∧ kit(med(a.dosis)) ∧ rx(a.dosis).status ≠ BORRADOR`.
  - `STD(a)` y `EMER(a)` son excluyentes (`emer(a)` es `false` en una y `true` en la otra). Una prescripción `BORRADOR`, `RECHAZADA`, `CANCELADA` o `SUSPENDIDA` en el momento de administrar **nunca** tiene administraciones, ni estándar ni de emergencia. Una prescripción `PRESCRITA` solo tiene administraciones de emergencia. (Que la prescripción pase después a `VALIDADA` o a `RECHAZADA` por la vía ordinaria no invalida la administración ya hecha: `H-27`.)
  - (b) Transición: `ADMINISTRADA` se alcanza desde `DISPENSADA` (estándar) **o** por creación directa de `d_e` en `ADMINISTRADA` dentro de la transacción de emergencia (`EMER`); no hay otra forma.
  - (c) Ninguna administración posterior a la suspensión: `rx.suspended_at ≠ ∅ ⇒ ∀ a de rx: a.administered_at ≤ rx.suspended_at` (igual que v1, vale para ambos flujos).
  - (d) Coherencia: `emer(a) ⇔ a.emergency_override = true`; `¬emer(a) ⇒ a.emergency_reason = ∅`.
- **Restricción física de BD:** las de v1 (FK de `prescription_id` y `batch_id`; `CHECK (status <> 'DISPENSADA' OR batch_id IS NOT NULL)`), que no se oponen a `d_e` porque nace `ADMINISTRADA`. Propuestas que la BD aún no tiene (**Sin dato**, decide Germán): `CHECK (emergency_override = false OR length(trim(emergency_reason)) >= 10)` en `dose_administrations` y el atributo `in_emergency_kit` en `medications`. **La BD no impone** que la prescripción esté `PRESCRITA` ni la pertenencia al kit en el momento de administrar: lo impone el servidor dentro de la transacción.
- **Ambigüedades e inconsistencias:** `H-19`, `H-21`, `H-22`, `H-23`, `H-26`, `H-27`.

## 4. `ESP-002` a `ESP-006` / `INV-002` a `INV-006` — Sin cambios

El texto completo está en `Especificacion_Formal_v1.md` §3. Lo único que cambia es el alcance: `Adm` ahora incluye las administraciones de emergencia, así que **las mismas precondiciones `PRE-002` a `PRE-006` se evalúan también en el flujo de emergencia, sin excepción**. Los invariantes se copian aquí idénticos a v1:

| ID | Regla | Invariante (idéntico a v1) | Aplica al flujo de emergencia |
|---|---|---|---|
| `ESP-002` / `INV-002` | `RN-002` | `∀ a ∈ Adm, ∀ al ∈ Alergias: (al.patient = a.patient_id ∧ al.ingrediente = ing(a.dosis)) ⇒ al.created_at > a.administered_at`. Es decir, no existe administración de un principio activo con una alergia registrada antes de ella. | Sí: la alergia bloquea la emergencia (`Rechazo(ALERGIA)`) |
| `ESP-003` / `INV-003` | `RN-003` | `∀ a ∈ Adm: acum(a.patient_id, ing(a.dosis), a.administered_at) ≤ maxDia(med(a.dosis))`. Si se cumple en el instante de cada administración, se cumple en cualquier instante posterior, porque la ventana solo puede perder términos al avanzar. | Sí: `acum` suma también las dosis de emergencia (`Rechazo(DOSIS_MAXIMA)`) |
| `ESP-004` / `INV-004` | `RN-004` | `∀ d: \|adm(d)\| ≤ 1 ∧ (d.status = ADMINISTRADA ⇔ \|adm(d)\| = 1)`. | Sí: cada `d_e` tiene a lo sumo una administración; el riesgo de dos emergencias sobre la misma prescripción es `H-24` |
| `ESP-005` / `INV-005` | `RN-005` | `∀ a ∈ Adm: a.scanned_qr_code = qr(a.patient_id) ∧ a.patient_id = pac(a.dosis)`. | Sí: sin QR exacto del paciente no hay emergencia (`Rechazo(QR_INVALIDO)`) |
| `ESP-006` / `INV-006` | `RN-006` | `∀ a ∈ Adm: ∃! l ∈ AuditLog: l.id = a.audit_log_id ∧ l.result = EXITO ∧ l.entity_id = a.scheduled_dose_id ∧ l.user_id = a.administered_by_id`; y `AuditLog` es de solo inserción (nunca `UPDATE` ni `DELETE`). | Sí: la administración de emergencia lleva el mismo evento `l` de `INV-006`, con acción y motivo de emergencia (`ESP-007`) |

Las precondiciones, postcondiciones, restricciones de BD y hallazgos (`H-01` a `H-14`) de estas seis especificaciones siguen vigentes tal como están en v1.

## 5. `ESP-007` / `INV-007` — Auditoría de emergencia y alerta retrospectiva a Farmacia (`RF-034`)

- **Requisito y trazabilidad:** `RF-034`, `RF-021`, `RF-026`, `RN-006`, `INC-001`; control relacionado `CTL-011` (auditoría) y `PN-06` (alertas).
- **Estados involucrados:** `AuditLog`, `Alert`, `Rev`, `Adm` (con `emer(a)`).
- **Precondición:** `PRE-007 ≡` es posible insertar, dentro de la transacción, el evento `l` (con acción y motivo de emergencia) y la alerta `al`.
- **Postcondición de éxito:** en la misma transacción de `Q_ok_E`:
  - `l`: `action = EMERGENCY_ADMINISTRATION` (nombre propuesto), `entity_type = ScheduledDose`, `entity_id = d_e`, `user_id = u.id`, `patient_id = pac(r)`, `result = EXITO`, `reason = er`. Es **el mismo** evento `l` que exige `INV-006`: no hay un segundo evento.
  - `al`: `type = EMERGENCIA_PENDIENTE_VALIDACION` (nombre propuesto), `scheduled_dose_id = d_e`, `patient_id = pac(r)`, `notify_pharmacy = true`, `is_resolved = false`, `triggered_at = t`, `due_at = t + plazo`.
- **Postcondición de rechazo por auditoría o alerta:** `¬PRE-007 ⇒ ROLLBACK completo ∧ no existe d_e ∧ Adm' = Adm ∧ Rechazo(AUDITORIA_NO_ESCRITA)`. Sin alerta a Farmacia no hay administración de emergencia.
- **Revisión retrospectiva (`revisarEmergencia`):** precondición `P0` de §2.2. Postcondición: se crea `rev(a)` con `rev.by = u.id`, `rev.at = t`, `rev.decision ∈ {CONFIRMADA, OBJETADA}`, se pone `al(a).is_resolved = true` y se audita (`EXITO`); `a` y `Adm` no cambian. Si `u.id = rx.prescribed_by_id`: `Rechazo(NO_AUTORIZADO)` (403) auditado (`RF-035`).
- **Invariante `INV-007`:**
  - (a) `∀ a ∈ Adm: emer(a) ⇒ ∃! l ∈ AuditLog: l.id = a.audit_log_id ∧ l.action = EMERGENCY_ADMINISTRATION ∧ l.reason = motivoE(a) ∧ ∃! al ∈ Alert: al.scheduled_dose_id = a.scheduled_dose_id ∧ al.type = EMERGENCIA_PENDIENTE_VALIDACION ∧ al.notify_pharmacy ∧ al.triggered_at = a.administered_at ∧ al.due_at = a.administered_at + plazo`.
  - (b) `∀ a ∈ Adm: ¬emer(a) ⇒ no existe alerta de tipo EMERGENCIA_PENDIENTE_VALIDACION con scheduled_dose_id = a.scheduled_dose_id`.
  - (c) `∀ rev ∈ Rev: rev.by.rol = FARMACEUTICO ∧ rev.by ≠ rx(a.dosis).prescribed_by_id ∧ rev.at ≥ a.administered_at`, y `al(a).is_resolved ⇔ ∃ rev(a)`.
  - (d) Obligación con plazo (propiedad con reloj, no solo de estado): `∀ a ∈ Adm, ∀ τ: emer(a) ∧ ¬∃ rev(a) ∧ τ > a.administered_at + plazo ⇒ la alerta al(a) figura vencida (escalada)`. El mecanismo de escalamiento es **Sin dato** (`H-25`).
  - `AuditLog` y `Rev` son de solo inserción.
- **Restricción física de BD:** existentes: `alerts (scheduled_dose_id, type, notify_pharmacy, is_resolved)` y `audit_logs` solo `INSERT`/`SELECT`. **No existen** (propuestas, **Sin dato**, decide Germán): el valor nuevo de `type`, la columna `due_at`, la tabla de revisiones y la clave foránea de `reason` con longitud mínima. El plazo de 30 min no se puede imponer con una restricción de BD: se vigila por reloj en el servidor.
- **Ambigüedades e inconsistencias:** `H-24`, `H-25`, `H-27`.

## 6. Matriz obligatoria v2: Requisito → Operación → Pre → Post → Invariante → Restricción → Evidencia

`Evidencia` queda en `Sin dato`; la evidencia del modelo v2 se enlaza a `EVI-MOD-002` cuando Neyls la aporte (no existe aún).

| Requisito | Operación | Pre | Post | Invariante | Restricción | Evidencia |
|---|---|---|---|---|---|---|
| `RN-001` + `RF-034` (`ESP-001v2`) | `administrarDosis` / `administrarEmergencia` | `PRE-001 ∨ PRE-E` (excluyentes) | Éxito estándar: `d' = ADMINISTRADA`. Éxito de emergencia: `Q_ok_E` con `r` en `PRESCRITA`. Rechazo: `ESTADO_INVALIDO`, `EMERGENCIA_MOTIVO_INVALIDO` o `EMERGENCIA_MEDICAMENTO_NO_PERMITIDO`, sin cambios, audita | `INV-001v2` | FK de `prescription_id`/`batch_id`; `CHECK (status <> 'DISPENSADA' OR batch_id IS NOT NULL)`; propuestas: `CHECK` del motivo, `in_emergency_kit`. Lo demás lo impone el servidor | Sin dato; prevista `EVI-MOD-002` (`PRO-001v2`, `PRO-007`) y `EVI-PRU-NNN` (casos `RF-034`) |
| `RN-002` (`ESP-002`) | ambas | `ing(d) ∉ Alg(pac(d))` | Sin cambios respecto a v1 | `INV-002` | Sin cambios | Sin dato; `EVI-MOD-NNN` |
| `RN-003` (`ESP-003`) | ambas | `acum + dosis ≤ maxDia` (incluye emergencias) | Sin cambios respecto a v1 | `INV-003` | Sin cambios | Sin dato; `EVI-MOD-NNN` |
| `RN-004` (`ESP-004`) | ambas | `d ≠ ADMINISTRADA ∧ adm(d) = ∅` | Sin cambios respecto a v1 | `INV-004` | Sin cambios | Sin dato; `EVI-MOD-NNN` |
| `RN-005` (`ESP-005`) | ambas | `q = qr(pac)` exacta | Sin cambios respecto a v1 | `INV-005` | Sin cambios | Sin dato; `EVI-MOD-NNN` |
| `RN-006` (`ESP-006`) | ambas | Auditoría insertable en la transacción | Sin cambios respecto a v1 | `INV-006` | Sin cambios | Sin dato; `EVI-MOD-NNN` |
| `RF-034` (`ESP-007`) | `administrarEmergencia`, `revisarEmergencia` | `PRE-007`; para la revisión: Farmacéutico distinto del prescriptor | Éxito: `l` de emergencia y alerta `al` a Farmacia (plazo 30 min). Fallo: `ROLLBACK`. Revisión: `rev` y alerta resuelta | `INV-007` | `alerts` existente; propuestas: tipo de alerta, `due_at`, tabla de revisiones | Sin dato; prevista `EVI-MOD-002` (`PRO-007`) y `EVI-PRU-NNN` |

Ninguna fila tiene celdas vacías. Donde la BD no puede imponer la regla, la columna `Restricción` lo dice y el control queda en el servidor.

## 7. Correspondencia entre requisito y comportamiento especificado

| Elemento de `Requisitos_v1.md` | Dónde queda cubierto |
|---|---|
| `RN-001` | `ESP-001v2` (estándar, sin cambio de comportamiento; la emergencia es una excepción acotada) |
| `RN-002` a `RN-006` | `ESP-002` a `ESP-006` (1 a 1, sin cambios) |
| `RF-014`, `CA-00` a `CA-06` | `ESP-001v2` y `ESP-002` a `ESP-006`, flujo estándar |
| `RF-034`, casos `E-1` a `E-8` (`Requisitos_v1.md` §2.2) | `E-1`: `Q_ok_E` + `ESP-007`; `E-2`: `¬PRE-001v2`; `E-3`: `EMERGENCIA_MOTIVO_INVALIDO`; `E-4`: `eo ∧ r ≠ PRESCRITA`; `E-5`: `EMERGENCIA_MEDICAMENTO_NO_PERMITIDO`; `E-6`: `ESP-002` a `ESP-005`; `E-7`: `PRE-007` falla ⇒ `ROLLBACK`; `E-8`: revisión del prescriptor ⇒ 403 |
| `RF-032` | `revisarEmergencia` (el Farmacéutico revisor no es el prescriptor); `PRO-006` de v1 sigue sin cambios |
| `RF-021`, `RF-026` | `ESP-007` (auditoría y alerta de emergencia) |

Los casos de prueba y las evidencias siguen en `Sin dato`: esta tabla muestra cobertura de especificación, no cumplimiento.

## 8. Qué debe cambiar en el modelo Alloy para v2 (para Neyls; sin resultados)

Este apartado es una **lista de lo que la especificación v2 exige al modelo**. No es un resultado: ningún comando se ejecutó.

| Elemento | En `samed_admin_dosis.als` (v1) | Lo que exige v2 |
|---|---|---|
| `Administracion` | Sin marca de emergencia | Agregar `emergencia` (`emer(a)`) y `motivoE`; agregar `kit` a `Medicamento` |
| `fact DominioBase`: "solo existen dosis para prescripciones validadas" | `d.prescripcion.estado in Validada + Completada + Suspendida` | Debe relajarse solo para dosis de emergencia (`Prescrita`), si no el modelo excluye el escenario por construcción |
| `fact INV_001_SoloPrescripcionValidada` | `estado in Validada + Completada` | `STD(a) ∨ EMER(a)` (§3) |
| `PRO_001`, `PRO_006` | Ninguna administración sobre `Prescrita`/`Borrador`/`Rechazada`/`Cancelada` | `PRO-001v2`: se cumple salvo emergencia acotada. `PRO_006` cambia solo en la parte de `Prescrita`; `Borrador`, `Rechazada` y `Cancelada` siguen excluidas |
| `PRO-007` (nueva) | No existe | Toda administración de emergencia tiene auditoría y alerta obligatoria a Farmacia (`INV-007`); la parte del plazo de 30 min es del reloj y se prueba aparte |
| `INV_002` a `INV_006`, `PRO_002` a `PRO_005` | Sin cambios | Deben seguir en `UNSAT` también con administraciones de emergencia en el alcance |
| Contraejemplo de `INC-001` | No existe (`Expediente_Verificacion_v1.md` §2) | `EVI-MOD-002`: `RF-034` sin acotar contra `INV-001` / `PRO-001` (previsto un contraejemplo `SAT` del `check`); `RF-034` acotado con `INV-001v2` (previsto sin contraejemplos). **Previsión sin verificar** |
| Correspondencia con v1 (`H-20`) | El `fact` excluye `Suspendida`, la especificación v1 (a) la admite | Alinear el modelo con `INV-001v2` (`STD` admite `Suspendida`) o corregir la especificación; decide Neyls con Juan |

## 9. Ambigüedades e inconsistencias nuevas

`Tipo`: **I** = inconsistencia entre documentos del repositorio; **A** = ambigüedad. `Decide`: quién debe resolverla.

| Etiqueta | Tipo | Hallazgo | Afecta | Propuesta | Decide |
|---|---|---|---|---|---|
| `H-19` | **I (crítica)** | `RF-034` estaba reservado para la pre-verificación de `PN-05` (`Requisitos_v1.md` §7.3 antiguo; `Matriz_Seguridad_v1.md` §5, `RES-001`) y allí se llama así. Ahora se asigna a la emergencia (instrucción de `INC-001`). `Matriz_Seguridad_v1.md` y la nota de `Plan_Certificacion_v1.md` citaban `RF-034` como reservado | `RF-034`, trazabilidad | Mantener `RF-034` = emergencia, pasar la pre-verificación a un ID nuevo (siguiente libre `RF-038`) y corregir la cita en `Matriz_Seguridad_v1.md` | Terry (IDs), Neyls (`Matriz_Seguridad`) |
| `H-20` | **I** | El modelo v1 admite en `INV_001` solo `Validada + Completada`, pero `INV-001` (a) de la especificación v1 admite también `SUSPENDIDA`. No contradice a v1 por la regla de que las dosis pendientes de una prescripción suspendida se cancelan, pero las dos redacciones no coinciden | `INV-001`, `INV-001v2`, `CI-501` | Alinear el modelo con `STD(a)` o aclarar que `SUSPENDIDA` se alcanza solo después de administrar | Neyls con Juan |
| `H-21` | A | Las dosis se generan al validar (`RF-011`); una prescripción `PRESCRITA` no tiene dosis. La emergencia crea una dosis `d_e` al administrar, y no se sabe si cuenta dentro de frecuencia × duración al validar después | `ESP-001v2`, `RF-011` | `d_e` es una dosis adicional con marca de emergencia; al validar se generan las dosis ordinarias, y el Farmacéutico revisa cuántas faltan | Juan con Germán, Farmacia sintética |
| `H-22` | A | La Ficha (§2) dice que el Médico "ordena el acceso de emergencia" y la Enfermería administra; `RF-034` pone `emergencyOverride` en la solicitud de quien administra. Tampoco existe el contrato (`AdministerDoseRequest` no lo trae; no hay `doseId` antes de administrar) | `RF-034`, `RF-014`, OpenAPI | Que la prescripción `PRESCRITA` emitida por un Médico sea la orden, y que Enfermería envíe `emergencyOverride` y el motivo. Forma del endpoint: Sin dato | Germán, Terry (CCB) |
| `H-23` | A | No existe el "kit de emergencia": el catálogo (`Medication`) no tiene ese atributo y la lista de medicamentos es **Sin dato** | `ESP-001v2` (`kit`) | Atributo `in_emergency_kit` y lista sintética corta | Juan con Germán |
| `H-24` | A | `RN-004` es por dosis. Dos solicitudes de emergencia simultáneas sobre la misma prescripción crean dos dosis `d_e` distintas y ambas pasan `INV-004`. Solo `RN-003` (máximo diario) las limita | `ESP-004`, `ESP-001v2`, `H-01` | Bloquear la fila de la prescripción y la clave `(paciente, principio activo)` y decidir si se permite más de una emergencia por prescripción `PRESCRITA` | Germán, Terry (CCB) |
| `H-25` | A | Falta definir qué pasa cuando vence el plazo de 30 min: tipo de alerta de escalamiento, a quién llega y cómo se calcula. Además `AlertType` de `packages/shared` no incluye el tipo nuevo (carpeta de Germán) | `ESP-007` (d), `PN-06` | Agregar el tipo `EMERGENCIA_PENDIENTE_VALIDACION` y un escalamiento al vencer `due_at` | Germán, Terry |
| `H-26` | A | "Motivo de al menos 10 caracteres": no se dice si se cuentan espacios. Un motivo de 10 espacios cumpliría la cuenta cruda | `valido(r)` | Contar sin espacios de los extremos (propuesto) | Juan |
| `H-27` | A | No se define qué pasa con una administración de emergencia si el Farmacéutico luego **rechaza** la prescripción por la vía ordinaria, ni si `OBJETADA` abre un incidente. La administración no se puede deshacer | `INV-001v2`, `ESP-007` | La administración queda registrada; `OBJETADA` queda auditada y escala al Médico y al CCB. Decisión clínica fuera de SAMed | Terry (CCB), Médico clínico sintético |

## 10. Qué no se pudo verificar

- No hay modelo Alloy v2 ni `EVI-MOD-002`: la contradicción y la coexistencia se razonan aquí desde las fórmulas, no están verificadas con la herramienta. Hasta que Neyls ejecute el modelo v2, no se puede afirmar un resultado de Alloy.
- No hay código ni pruebas de `RF-034`: ninguna postcondición se comprobó contra una implementación; toda `Evidencia` es `Sin dato`.
- No existe la lista del kit de emergencia ni los valores del catálogo sintético (`max_daily_dose_mg`), así que `PRE-E` y `ESP-003` no se pueden ejemplificar con números.
- No existe el texto de `ACT-005` (decisión del CCB): el plazo de 30 min y los demás valores "propuesto" salen de las instrucciones de `INC-001`, no de un acta.
- No se revisó `apps/api`, ni el contrato `openapi.yaml`, ni `packages/shared` (carpetas de Germán): los impactos listados son propuestas, no cambios hechos.
