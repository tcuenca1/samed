# Especificación formal de los requisitos críticos de SAMed

ID: `CI-402` · Versión: `v1` · Fecha: `2026-12-15` · Dueño: Juan · Estado: `Propuesto` · Datos 100 % sintéticos

Fuentes: `docs/01_sistema/Requisitos_v1.md` (`CI-102`), `docs/01_sistema/Procesos_v1.md` (`CI-103`, §0 y `PN-05`), `docs/01_sistema/Modelo_Datos_v1.md` (`CI-105`, §2 y §4), `docs/01_sistema/Arquitectura_v1.md` (`CI-104`), `docs/02_seguridad/Matriz_Seguridad_v1.md` (`CI-203`), `packages/shared/openapi.yaml` (`POST /doses/{doseId}/administer`).

## 0. Alcance y límites de este documento

- Formaliza las seis reglas críticas del proceso `PN-05` (`RN-001` a `RN-006`), por encima del mínimo de tres que pide el enunciado. Cada regla da una especificación `ESP-00k` y un invariante `INV-00k` con el mismo número `k`.
- La notación es lógica de predicados escrita en texto, sin herramienta que la ejecute. **No se corrió ningún modelo Alloy ni ninguna prueba.** `docs/06_modelo_verificacion/` está vacío: el modelo de Neyls (`PRO-001` a `PRO-006`, `CI-501`) aún no existe. Por eso no se puede afirmar ni negar que haya contradicción con él (regla §12 del enunciado); la correspondencia `INV-00k` ↔ `PRO-00k` es una **previsión sin verificar**.
- Toda columna de evidencia está en `Sin dato`. Los hallazgos de la §6 (`H-01` a `H-14`) son etiquetas locales de este documento, no IDs de la convención; Terry decide si se registran como cambios, riesgos o `INC-`.
- El código (`apps/api`) no existe todavía: se especifica el comportamiento exigido, no el implementado.

## 1. Estados y modelo abstracto

Los estados son exactamente los de `Procesos_v1.md` §0 (en BD, `Modelo_Datos_v1.md` §2).

| Entidad | Estados |
|---|---|
| Prescripción (`rx`) | `BORRADOR`, `PRESCRITA`, `VALIDADA`, `RECHAZADA`, `CANCELADA`, `SUSPENDIDA`, `COMPLETADA` |
| Dosis (`d`) | `PROGRAMADA`, `DISPENSADA`, `ADMINISTRADA`, `OMITIDA`, `CANCELADA` |
| Resultado de auditoría | `EXITO`, `BLOQUEADO`, `ERROR` |

Funciones auxiliares (todas se leen del estado de la BD):

- `rx(d)`: prescripción de la dosis `d`. `pac(d)`: su paciente. `med(d)`: su medicamento. `ing(d)`: principio activo normalizado de `med(d)` (minúsculas, sin acentos).
- `dosis(d)`: `dose_mg` de la dosis `d` (siempre `> 0`). `maxDia(m)`: `max_daily_dose_mg` del medicamento `m`.
- `qr(p)`: `qr_code` del paciente `p`. `Alg(p)`: conjunto de principios activos normalizados de las alergias de `p`.
- `Adm`: conjunto de registros `DoseAdministration`. `adm(d)`: el registro de `d`, si existe.
- `acum(p, i, t) = Σ { a.dose_mg | a ∈ Adm, pac(a.dosis) = p, ing(a.dosis) = i, t − 24 h < a.administered_at ≤ t }` (ventana semiabierta; ver `H-06`).

Estado anterior: sin prima. Estado posterior: con prima (`d'`, `Adm'`).

## 2. Operación especificada

```
administrarDosis(u, d, q, n) → Exito(a) | Rechazo(motivo)
```

- `u`: usuario autenticado. `d`: identificador de la `ScheduledDose` (`{doseId}`). `q`: `scannedQrCode`. `n`: notas opcionales.
- `t`: instante leído en el servidor dentro de la transacción. El cliente no lo envía (`AdministerDoseRequest` solo trae `scannedQrCode` y `notes`).
- `motivo ∈ { NO_AUTORIZADO, NO_EXISTE, YA_ADMINISTRADA, ESTADO_INVALIDO, QR_INVALIDO, ALERGIA, DOSIS_MAXIMA, AUDITORIA_NO_ESCRITA }`.
- Se ejecuta en una sola transacción con bloqueo de la fila de `d` (`SELECT … FOR UPDATE`, `Arquitectura_v1.md` y `Modelo_Datos_v1.md` §4).

**Precondición común `P0`** (`RF-003`, `RNF-002`): `u.rol = ENFERMERIA ∧ u.activo ∧ sesión vigente ∧ d existe`. Si falla: `Rechazo(NO_AUTORIZADO)` (403/401) o `Rechazo(NO_EXISTE)` (404); no cambia ningún dato y se audita el 403 (`RF-035`).

**Verificación normativa.** `Procesos_v1.md` verifica dos veces (pasos 4 y 6). Para esta especificación **solo vale la verificación hecha dentro de la transacción, con la fila bloqueada** (paso 6). La del paso 4 es informativa para la interfaz y no garantiza nada (puede quedar vieja; ver `H-09`).

**Orden de las verificaciones (propuesto, ver `H-02`):** `P0` → `RN-004` → `RN-001` → `RN-005` → `RN-002` → `RN-003` → escritura atómica (`RN-006`). El orden solo decide qué `motivo` se informa cuando fallan varias a la vez; todas dejan el estado intacto, así que el modelo formal no debe depender de él.

**Postcondición común de rechazo `Q_rech`:** `d' = d ∧ Adm' = Adm ∧ stock' = stock ∧ rx(d)' = rx(d)`, y se registra un evento de auditoría con `result = BLOQUEADO` en una transacción independiente (ver `ESP-006` y `H-04`).

**Postcondición común de éxito `Q_ok`** (se detalla en cada `ESP`): se crea `a` con `a.scheduled_dose_id = d`, `a.patient_id = pac(d)`, `a.administered_by_id = u.id`, `a.dose_mg = dosis(d)`, `a.scanned_qr_code = q`, `a.administered_at = t`, `a.audit_log_id = l.id`; `d'.status = ADMINISTRADA`; y se crea el evento de auditoría `l` con `result = EXITO`.

Efecto sobre la prescripción (`PN-05` paso 7): `rx(d)'.status = COMPLETADA` si y solo si, tras el cambio, ninguna dosis de `rx(d)` está en `PROGRAMADA` ni `DISPENSADA`; en otro caso `rx(d)'.status = rx(d).status` (ver `H-09`).

## 3. Especificaciones `ESP-001` a `ESP-006`

### `ESP-001` / `INV-001` — Estado válido de prescripción y dosis (`RN-001`)

- **Requisito y trazabilidad:** `RN-001`, `RF-014`, `RF-016`, `CA-00`, `CA-01`; `RSK-005`, `CTL-005`.
- **Estados involucrados:** `rx(d)` ∈ {`BORRADOR`, `PRESCRITA`, `VALIDADA`, `RECHAZADA`, `CANCELADA`, `SUSPENDIDA`, `COMPLETADA`}; `d` ∈ {`PROGRAMADA`, `DISPENSADA`, `ADMINISTRADA`, `OMITIDA`, `CANCELADA`}.
- **Precondición:** `PRE-001 ≡ rx(d).status = VALIDADA ∧ d.status = DISPENSADA`.
- **Postcondición de éxito:** `d'.status = ADMINISTRADA` y `a ∈ Adm'` (resto en `Q_ok`).
- **Postcondición de rechazo:** `¬PRE-001 ⇒ Rechazo(ESTADO_INVALIDO) ∧ Q_rech`. El mensaje indica el estado encontrado (`CA-01`).
- **Invariante `INV-001`:**
  - (a) Toda administración es de una dosis administrada y de una prescripción que alguna vez fue validada: `∀ a ∈ Adm: a.dosis.status = ADMINISTRADA ∧ rx(a.dosis).status ∈ {VALIDADA, SUSPENDIDA, COMPLETADA}`. (Una prescripción `BORRADOR`, `PRESCRITA`, `RECHAZADA` o `CANCELADA` nunca tiene administraciones.)
  - (b) Transición: `ADMINISTRADA` solo se alcanza desde `DISPENSADA`.
  - (c) Ninguna administración posterior a la suspensión: `rx.suspended_at ≠ ∅ ⇒ ∀ a de rx: a.administered_at ≤ rx.suspended_at`.
- **Restricción física de BD:** claves foráneas `scheduled_doses.prescription_id → prescriptions.id` y `scheduled_doses.batch_id → medication_batches.id`; `CHECK (status <> 'DISPENSADA' OR batch_id IS NOT NULL)` en `scheduled_doses`. **La BD no impone que la prescripción esté `VALIDADA` ni la transición de estados:** eso lo impone solo el servidor, dentro de la transacción.
- **Ambigüedades e inconsistencias:** `H-02`, `H-09`, `H-12`.

### `ESP-002` / `INV-002` — Sin alergia al principio activo (`RN-002`)

- **Requisito y trazabilidad:** `RN-002`, `RF-007`, `RF-010`, `CA-02`; `RSK-003`, `CTL-003`.
- **Estados involucrados:** `d.status = DISPENSADA` (entrada), `Alg(pac(d))` (consulta).
- **Precondición:** `PRE-002 ≡ ing(d) ∉ Alg(pac(d))`, evaluada **dentro de la transacción** aunque la alergia se haya registrado después de validar (`CA-02`). Coincidencia exacta de principio activo; la reactividad cruzada queda fuera de v1 (`RN-002`, `RES-002`).
- **Postcondición de éxito:** `Q_ok`; `Alg` no cambia.
- **Postcondición de rechazo:** `¬PRE-002 ⇒ Rechazo(ALERGIA) ∧ Q_rech`, con la alergia mostrada.
- **Invariante `INV-002`:** `∀ a ∈ Adm, ∀ al ∈ Alergias: (al.patient = a.patient_id ∧ al.ingrediente = ing(a.dosis)) ⇒ al.created_at > a.administered_at`. Es decir, no existe administración de un principio activo con una alergia registrada antes de ella.
- **Restricción física de BD:** `UNIQUE (patient_id, active_ingredient)` e índice `idx_allergies_patient_ingredient` en `allergies`. No existe restricción que relacione una alergia con las administraciones: lo impone el servidor.
- **Ambigüedades e inconsistencias:** `H-07`, `H-09`.

### `ESP-003` / `INV-003` — Dosis máxima diaria (`RN-003`)

- **Requisito y trazabilidad:** `RN-003`, `RF-010`, `CA-03`; `RSK-004`, `CTL-004`.
- **Estados involucrados:** `d.status = DISPENSADA`; `Adm` (para el acumulado).
- **Precondición:** `PRE-003 ≡ acum(pac(d), ing(d), t) + dosis(d) ≤ maxDia(med(d))`. Igualarlo está permitido (`CA-03`).
- **Postcondición de éxito:** `acum'(pac(d), ing(d), t) = acum(pac(d), ing(d), t) + dosis(d)`.
- **Postcondición de rechazo:** `¬PRE-003 ⇒ Rechazo(DOSIS_MAXIMA) ∧ Q_rech`, informando acumulado y máximo (`CA-03`).
- **Invariante `INV-003`:** `∀ a ∈ Adm: acum(a.patient_id, ing(a.dosis), a.administered_at) ≤ maxDia(med(a.dosis))`. Si se cumple en el instante de cada administración, se cumple en cualquier instante posterior, porque la ventana solo puede perder términos al avanzar.
- **Restricción física de BD:** `CHECK (dose_mg > 0)` en `prescriptions`, `scheduled_doses` y `dose_administrations`; `CHECK (max_daily_dose_mg > 0)` en `medications`; índice `idx_dose_admin_patient_time (patient_id, administered_at)`. **Ninguna restricción de BD puede imponer una suma de ventana móvil:** el control es solo del servidor.
- **Ambigüedades e inconsistencias:** **`H-01` (crítico)**, `H-05`, `H-06`.

### `ESP-004` / `INV-004` — Unicidad de la administración (`RN-004`)

- **Requisito y trazabilidad:** `RN-004`, `RF-014`, `RNF-003`, `RNF-013`, `CA-04`; `RSK-002`, `CTL-002`.
- **Estados involucrados:** `d.status` (`DISPENSADA` → `ADMINISTRADA`); presencia de `adm(d)`.
- **Precondición:** `PRE-004 ≡ d.status ≠ ADMINISTRADA ∧ adm(d) = ∅`, evaluada con la fila de `d` bloqueada.
- **Postcondición de éxito:** `|adm'(d)| = 1 ∧ d'.status = ADMINISTRADA`.
- **Postcondición de rechazo:** `¬PRE-004 ⇒ Rechazo(YA_ADMINISTRADA) ∧ Q_rech` (409, "dosis ya administrada").
- **Concurrencia:** para dos invocaciones concurrentes sobre la misma `d`, como máximo una devuelve `Exito`; la otra devuelve `YA_ADMINISTRADA` y queda auditada (`CA-04`). Lo mismo para un reintento posterior a una caída (`RNF-013`).
- **Invariante `INV-004`:** `∀ d: |adm(d)| ≤ 1 ∧ (d.status = ADMINISTRADA ⇔ |adm(d)| = 1)`.
- **Restricción física de BD:** `UNIQUE (scheduled_dose_id)` en `dose_administrations`; columna `version` en `scheduled_doses`; bloqueo `FOR UPDATE`. La BD garantiza `|adm(d)| ≤ 1`, pero **no** la equivalencia con `d.status` (`H-12`).
- **Ambigüedades e inconsistencias:** `H-08`, `H-12`, `H-14`.

### `ESP-005` / `INV-005` — Verificación exacta del QR del paciente (`RN-005`)

- **Requisito y trazabilidad:** `RN-005`, `RF-014`, `RF-018`, `CA-05`; `RSK-001`, `CTL-001`.
- **Estados involucrados:** `d.status = DISPENSADA`; `qr(pac(d))`.
- **Precondición:** `PRE-005 ≡ q ≠ ∅ ∧ q = qr(pac(d))` (igualdad exacta de cadenas, sin normalizar).
- **Postcondición de éxito:** `a'.scanned_qr_code = qr(pac(d))`.
- **Postcondición de rechazo:** `¬PRE-005 ⇒ Rechazo(QR_INVALIDO) ∧ Q_rech`. Vale para QR de otro paciente, QR inválido o confirmación sin escanear (`CA-05`).
- **Invariante `INV-005`:** `∀ a ∈ Adm: a.scanned_qr_code = qr(a.patient_id) ∧ a.patient_id = pac(a.dosis)`.
- **Restricción física de BD:** `UNIQUE (qr_code)` y `NOT NULL` en `patients.qr_code`; `scanned_qr_code NOT NULL` en `dose_administrations`. **La BD no compara** el QR leído con el del paciente: es un control del servidor.
- **Ambigüedades e inconsistencias:** **`H-03`**, `H-10`, `H-11`.

### `ESP-006` / `INV-006` — Auditoría atómica con la administración (`RN-006`)

- **Requisito y trazabilidad:** `RN-006`, `RF-020`, `RF-021`, `RNF-005`, `CA-06`; `RSK-011`, `CTL-011`.
- **Estados involucrados:** `d.status`, `Adm`, `AuditLog`.
- **Precondición:** `PRE-006 ≡` la inserción del evento de auditoría `l` es posible dentro de la transacción.
- **Postcondición de éxito:** en una misma transacción se inserta `l` (`action` de administración, `entity_type = ScheduledDose`, `entity_id = d`, `user_id = u.id`, `patient_id = pac(d)`, `result = EXITO`), después `a` con `a.audit_log_id = l.id`, y luego `d'.status = ADMINISTRADA`. Todo se confirma junto o nada. El orden de inserción (`l` antes que `a`) evita la dependencia circular, porque `a.audit_log_id` es `NOT NULL`.
- **Postcondición de rechazo por auditoría:** `¬PRE-006 ⇒ ROLLBACK completo ∧ d' = d ∧ Adm' = Adm ∧ Rechazo(AUDITORIA_NO_ESCRITA)` y se informa el error (`CA-06`).
- **Invariante `INV-006`:** `∀ a ∈ Adm: ∃! l ∈ AuditLog: l.id = a.audit_log_id ∧ l.result = EXITO ∧ l.entity_id = a.scheduled_dose_id ∧ l.user_id = a.administered_by_id`; y `AuditLog` es de solo inserción (nunca `UPDATE` ni `DELETE`).
- **Restricción física de BD:** `audit_log_id UUID NOT NULL REFERENCES audit_logs(id)` en `dose_administrations`; permisos de `audit_logs` limitados a `INSERT` y `SELECT`. `entity_id` es texto sin clave foránea: la BD no impone que `l.entity_id` sea la dosis correcta.
- **Ambigüedades e inconsistencias:** **`H-04`**, `H-13`.

## 4. Matriz obligatoria: Requisito → Operación → Pre → Post → Invariante → Restricción → Evidencia

`Evidencia` queda en `Sin dato`. Las pruebas y el modelo previstos usan `NNN` porque Terry asigna los números en el registro de evidencias (`Convencion_IDs.md`).

| Requisito | Operación | Pre | Post | Invariante | Restricción | Evidencia |
|---|---|---|---|---|---|---|
| `RN-001` (`ESP-001`) | `administrarDosis` | `rx(d) = VALIDADA ∧ d = DISPENSADA` | Éxito: `d' = ADMINISTRADA`. Rechazo: `ESTADO_INVALIDO`, sin cambios, audita | `INV-001` | FK de `prescription_id` y `batch_id`; `CHECK (status <> 'DISPENSADA' OR batch_id IS NOT NULL)`. El resto lo impone el servidor | Sin dato; prevista `EVI-MOD-NNN` (`PRO` de Neyls) y `EVI-PRU-NNN` (`CA-01`) |
| `RN-002` (`ESP-002`) | `administrarDosis` | `ing(d) ∉ Alg(pac(d))`, evaluada en la transacción | Éxito: `Q_ok`. Rechazo: `ALERGIA`, sin cambios, audita | `INV-002` | `UNIQUE (patient_id, active_ingredient)` e índice en `allergies`; el cruce con administraciones lo impone el servidor | Sin dato; prevista `EVI-MOD-NNN` y `EVI-PRU-NNN` (`CA-02`) |
| `RN-003` (`ESP-003`) | `administrarDosis` | `acum(p, i, t) + dosis(d) ≤ maxDia(med(d))` | Éxito: `acum' = acum + dosis(d)`. Rechazo: `DOSIS_MAXIMA`, sin cambios, audita | `INV-003` | `CHECK (dose_mg > 0)`, `CHECK (max_daily_dose_mg > 0)`, índice `idx_dose_admin_patient_time`. La suma de 24 h no se puede imponer en BD | Sin dato; prevista `EVI-MOD-NNN` y `EVI-PRU-NNN` (`CA-03`) |
| `RN-004` (`ESP-004`) | `administrarDosis` | `d ≠ ADMINISTRADA ∧ adm(d) = ∅`, con la fila bloqueada | Éxito: `\|adm'(d)\| = 1`. Rechazo: `YA_ADMINISTRADA` (409), sin cambios, audita | `INV-004` | `UNIQUE (scheduled_dose_id)`; `version`; `FOR UPDATE`. La BD no impone `ADMINISTRADA ⇔ \|adm\| = 1` | Sin dato; prevista `EVI-MOD-NNN` y `EVI-PRU-NNN` (`CA-04`, concurrencia) |
| `RN-005` (`ESP-005`) | `administrarDosis` | `q ≠ ∅ ∧ q = qr(pac(d))` (exacta) | Éxito: `a'.scanned_qr_code = qr(pac(d))`. Rechazo: `QR_INVALIDO`, sin cambios, audita | `INV-005` | `UNIQUE (qr_code)`, `NOT NULL`. La comparación la hace el servidor | Sin dato; prevista `EVI-MOD-NNN` y `EVI-PRU-NNN` (`CA-05`) |
| `RN-006` (`ESP-006`) | `administrarDosis` | Inserción de auditoría posible en la transacción | Éxito: `l`, `a` y `d'` en una sola transacción. Fallo: `ROLLBACK`, `AUDITORIA_NO_ESCRITA` | `INV-006` | `audit_log_id NOT NULL REFERENCES audit_logs(id)`; `audit_logs` solo `INSERT`/`SELECT` | Sin dato; prevista `EVI-MOD-NNN` y `EVI-PRU-NNN` (`CA-06`) |

Ninguna fila tiene celdas vacías. Donde la BD no puede imponer la regla, la columna `Restricción` lo dice y el control queda en el servidor.

## 5. Correspondencia entre requisito y comportamiento especificado

| Elemento de `Requisitos_v1.md` | Dónde queda cubierto |
|---|---|
| `RN-001` a `RN-006` | `ESP-001` a `ESP-006` (1 a 1) |
| `CA-00` (caso feliz) | `Q_ok` con `PRE-001` a `PRE-006` verdaderas |
| `CA-01` a `CA-06` | `ESP-001` a `ESP-006` respectivamente (rechazo de cada una) |
| `RF-014` | Operación `administrarDosis` completa (`§2`) |
| `RF-020` | `ESP-006` (reversión completa) |
| `RNF-003`, `RNF-013` | `ESP-004` (concurrencia y reintento); `H-01` y `H-08` abiertos |
| `RNF-015` | No se formaliza aquí: es un requisito del cliente móvil (`H-13`); se trata en `INC-CR-3` del expediente Cleanroom |
| `CTL-001`, `CTL-002`, `CTL-003`, `CTL-004`, `CTL-005`, `CTL-011` | `ESP-005`, `ESP-004`, `ESP-002`, `ESP-003`, `ESP-001`, `ESP-006` |

Los casos de prueba y las evidencias siguen en `Sin dato`: esta tabla muestra cobertura de especificación, no cumplimiento.

## 6. Ambigüedades e inconsistencias detectadas

`Tipo`: **I** = inconsistencia entre documentos del repositorio; **A** = ambigüedad. `Decide`: quién debe resolverla.

| Etiqueta | Tipo | Hallazgo | Afecta | Propuesta | Decide |
|---|---|---|---|---|---|
| `H-01` | **I (crítica)** | `RN-003` se comprueba con una suma por paciente y principio activo, pero el bloqueo previsto (`FOR UPDATE`) es solo sobre la fila de **una** dosis. Dos dosis distintas del mismo paciente y principio activo, administradas a la vez desde dos terminales, pueden leer el mismo acumulado y superar el máximo. `Arquitectura_v1.md` dice solo "nivel de aislamiento adecuado" sin fijarlo. Esto contradice `INV-003` bajo concurrencia | `ESP-003`, `INV-003`, `RNF-003` | Añadir un bloqueo por `(paciente, principio activo)` (p. ej. advisory lock) o aislamiento `SERIALIZABLE` con reintento, y probarlo con peticiones concurrentes sobre dos dosis | Germán (diseño), Neyls (modelar la intercalación) |
| `H-02` | A | Los documentos no dicen qué rechazo se informa cuando fallan varias reglas a la vez (p. ej. dosis ya administrada, que también viola `RN-001`) | `ESP-001`, `ESP-004` | Orden propuesto de la §2; si se cambia, no afecta a los invariantes | Juan con Germán |
| `H-03` | **I** | `CA-05` exige auditar el intento "sin escanear", pero `AdministerDoseRequest` exige `scannedQrCode` con `minLength: 4` y `RF-018` rechaza entradas inválidas con 400 antes de llegar al servicio: ese 400 podría no dejar auditoría | `ESP-005`, `CA-05`, `RF-018` | Permitir que la validación de forma se haga dentro del servicio y audite, o aceptar que el 400 de formato no se audita y corregir `CA-05` | Juan, Terry (cambio de `Requisitos_v1.md` u OpenAPI) |
| `H-04` | **I** | `CA-01` a `CA-05` piden auditar cada rechazo, y `RN-006` exige auditar en la misma transacción que la administración. Un rechazo no puede quedar en esa transacción si se revierte; hace falta una transacción aparte. Además, si la auditoría misma falla (`CA-06`), no se puede dejar registro en BD: solo queda el log estructurado | `ESP-006` | Fijar que el éxito audita en la misma transacción y el rechazo en una transacción independiente; declarar que `AUDITORIA_NO_ESCRITA` solo deja rastro en el log (`RNF-005`) | Juan, Germán |
| `H-05` | A | `RN-003` habla de máximo por principio activo, pero `max_daily_dose_mg` está en `Medication`. Dos medicamentos con el mismo principio activo pueden tener máximos distintos; además existe un campo `unit` y las columnas están en mg. El catálogo sintético sigue sin valores (`Sin dato`) | `ESP-003` | Un máximo por principio activo, o tomar el menor de los máximos y exigir `unit = mg` | Juan con Germán |
| `H-06` | A | `RN-003` dice "últimas 24 h" sin fijar bordes ni reloj. Solo cuentan administraciones registradas en SAMed; dosis físicas no registradas (`RES-001`) y `OMITIDA` no suman | `ESP-003` | Ventana `(t − 24 h, t]` con `t` del servidor, como en la §1 | Juan |
| `H-07` | A | No hay requisito para retirar o editar una alergia, ni se impide `no_known_allergies = true` junto con filas de alergia. Se asume que las alergias no se borran en v1 | `ESP-002`, `INV-002` | Añadir una regla `no_known_allergies = true ⇒ Alg(p) = ∅` y decidir si se podrá retirar alergias | Juan, Neyls |
| `H-08` | A | Ante un reintento tras caída, la especificación devuelve `YA_ADMINISTRADA` (409). Si la primera respuesta se perdió, el cliente no distingue su éxito del rechazo. `RSK-015` menciona protección idempotente sin definirla | `ESP-004`, `RNF-013` | Definir clave de idempotencia, o devolver el registro original al mismo usuario | Germán, Juan |
| `H-09` | A | Tres puntos sin bloqueo: (1) no se bloquea la fila de la prescripción, así que una suspensión concurrente puede dejar pasar una administración (rompe `INV-001(c)`); (2) el paso 7 de `PN-05` (`COMPLETADA`) no dice si va en la misma transacción; (3) una alergia registrada entre la lectura y el `COMMIT` | `ESP-001`, `ESP-002` | Bloquear también `prescriptions` y poner el paso 7 en la misma transacción | Germán, Neyls |
| `H-10` | A | "Verificación exacta" del QR no define mayúsculas, espacios ni qué pasa si se reemite el QR del paciente (se asume inmutable) | `ESP-005` | Igualdad estricta de cadenas, QR inmutable en v1 | Juan |
| `H-11` | A | `scheduled_doses.patient_id` y `dose_mg` repiten datos de la prescripción, sin restricción que garantice que coincidan | `ESP-005`, `INV-005` | `CHECK` o clave compuesta, o derivar solo de la prescripción | Germán |
| `H-12` | A | La BD no liga `d.status = ADMINISTRADA` con la existencia de `adm(d)`; un fallo parcial fuera de la transacción dejaría estados incoherentes | `ESP-001`, `ESP-004` | Disparador o verificación periódica; prueba de integridad en `RNF-205` | Germán |
| `H-13` | A | `RNF-015` (bloqueo sin conexión) es del cliente móvil: el servidor no puede saber si el cliente estaba sin conexión, así que no se puede formalizar como pre/post del servidor | `RNF-015` | Tratarlo en el diseño del cliente (`INC-CR-3`) y probarlo en el móvil | Juan, Germán |
| `H-14` | A | Se mencionan a la vez la columna `version` y el bloqueo `FOR UPDATE`; no se dice cuál es el mecanismo principal de `RN-004` | `ESP-004` | Declarar `FOR UPDATE` como principal y `UNIQUE` como respaldo físico; si se usa `version`, definir el reintento | Germán |

## 7. Qué no se pudo verificar

- No hay modelo Alloy (`CI-501`, `docs/06_modelo_verificacion/` vacío): no se contrastó ningún `INV-00k` con `PRO-00k`. Esa correspondencia sigue pendiente.
- No hay código ni pruebas: ninguna postcondición se comprobó contra una implementación; toda `Evidencia` es `Sin dato`.
- Los valores del catálogo sintético (`max_daily_dose_mg`) siguen en `Sin dato`, así que `ESP-003` no se puede ejemplificar con números.
- El texto de `ACT-002` no está en el repositorio: los valores aprobados se tomaron de `Requisitos_v1.md` ya actualizado.
