# Plan de incrementos Cleanroom — Módulo crítico `PN-05` (`administrations`)

ID: `CI-401` (parte) · Versión: `v1` · Fecha: `2026-12-15` · Responsable: `Germán` · Estado: `Propuesto` · Datos 100 % sintéticos

Fuentes: `docs/01_sistema/Arquitectura_v1.md` (`CI-104`), `docs/01_sistema/Modelo_Datos_v1.md` (`CI-105`), `docs/01_sistema/Requisitos_v1.md` (`CI-102`), `docs/01_sistema/Procesos_v1.md` (`CI-103`), `packages/shared/openapi.yaml` (`CI-605`), `docs/02_seguridad/Matriz_Seguridad_v1.md` (`CI-203`), `docs/03_confiabilidad/Plan_Inyeccion_Fallos_v1.md` (`CI-301`), `docs/10_metricas/Catalogo_Metricas_v1.md` (`CI-901`), `docs/07_configuracion/Convencion_IDs.md` (`CI-803`).

> **Principio de integridad y evidencia:** Este documento establece el diseño técnico incremental y los criterios de verificación por inspección Cleanroom previos a la codificación del módulo `apps/api/src/administrations/`. **No existe código implementado ni pruebas ejecutadas aún:** todos los casos `TC-110` a `TC-118` figuran en estado `No ejecutado` y toda métrica o evidencia permanece en `Sin dato` hasta la ejecución real sobre los tags `inc-1`, `inc-2`, `inc-3` y `v1.0.0`.

---

## 1. Separación Cleanroom frente al ciclo estándar de detección-corrección (`MET-009`)

El proyecto SAMed aplica deliberadamente dos disciplinas de construcción distintas sobre el mismo repositorio para evaluar cuantitativamente el impacto del enfoque Cleanroom mediante la métrica **`MET-009`** (*Densidad de defectos: módulo Cleanroom frente al resto*, medida en `DEF/KLOC` sobre `v1.0.0`):

| Dimensión | Módulo Cleanroom (`apps/api/src/administrations/`) | Resto de módulos (ciclo detección-corrección) |
|---|---|---|
| **Alcance exacto** | Proceso crítico **`PN-05`** (administración segura de dosis: `POST /doses/{doseId}/administer`, validadores de dominio `RN-001`..`RN-006`, repositorio transaccional con bloqueo pesimista y cierre automático de prescripción). | Módulos API `auth`, `users`, `patients`, `prescriptions`, `pharmacy`, `audit`, `alerts`, `reports`, `interactions-client`, `health`, más clientes `apps/web/` y `apps/mobile/`. |
| **Disciplina de diseño** | Especificación previa obligatoria (`ESP-001`..`ESP-006`, `INV-001`..`INV-006`) y refinamiento paso a paso en **3 incrementos acumulativos verificables** (`INC-CR-1`, `INC-CR-2`, `INC-CR-3`). | Diseño basado en `Arquitectura_v1.md`, `Modelo_Datos_v1.md` y `openapi.yaml`, con iteración estándar código-prueba-corrección. |
| **Verificación antes de ejecutar** | **Inspección formal de caja clara (*clear-box verification*):** cada función del incremento se revisa línea a línea contra pre/postcondiciones e invariantes antes de correr pruebas unitarias. | Revisión estándar de Pull Request + pruebas unitarias/integración. |
| **Política de depuración** | **Sin depuración a ciegas (*no ad-hoc debugging*):** si una prueba `TC-11x` falla, se detiene la ejecución, se regresa a la especificación e inspección de caja clara, se corrige la causa raíz en el diseño/código y se registra el defecto `DEF-1xx`. | Depuración iterativa habitual con registro de defectos en Issues de GitHub (`defecto`). |
| **Línea de corte para `MET-009`** | Numerador: Issues `defecto` con etiqueta/ámbito `administrations` (`DEF_cleanroom`). Denominador: líneas lógicas medidas con `cloc` en `apps/api/src/administrations/` (`KLOC_cleanroom`). | Numerador: Issues `defecto` del resto del código (`DEF_resto`). Denominador: líneas lógicas medidas con `cloc` fuera de `apps/api/src/administrations/` (`KLOC_resto`). |
| **Promoción y etiquetado** | Cada incremento requiere 100 % del checklist de inspección aprobado y 100 % de pruebas `TC-11x` en estado `Pasa` antes de emitir su tag (`inc-1`, `inc-2`, `inc-3`). | Integración continua hacia `develop` y consolidación en `v1.0.0`. |

### Delimitación de responsabilidades dentro de `apps/api/src/administrations/`

- **Núcleo Cleanroom (objeto de `INC-CR-1`..`INC-CR-3`):** el flujo transaccional de **`POST /doses/{doseId}/administer`** (`RF-014`, `RN-001`..`RN-006`, `CA-00`..`CA-06`, `RNF-003`, `RNF-013`, `RNF-015`).
- **Operaciones auxiliares del mismo módulo (`GET /doses/pending` — `RF-024` y `POST /doses/{doseId}/omit` — `RF-015`):** comparten el módulo NestJS para respetar la cohesión arquitectónica de `Arquitectura_v1.md` §3, pero no relajan ninguna regla del núcleo `administer`; toda modificación dentro de `apps/api/src/administrations/` se somete al mismo protocolo de inspección para no contaminar el cálculo de `MET-009`.
- **Relación con `apps/api/src/audit/`:** el módulo `administrations` no accede directamente a comandos destructivos sobre `audit_logs`; consume un puerto *append-only* (`AuditRepository.createInTransaction(tx, event)`) que participa en la misma `prisma.$transaction`.

---

## 2. Diseño detallado de los 3 incrementos Cleanroom

### 2.1 `INC-CR-1` (`tag inc-1`) — Flujo base, autorización RBAC, `INV-001` (`RN-001`) e `INV-005` (`RN-005`)

#### Objetivo del incremento
Construir la columna vertebral del endpoint `POST /doses/{doseId}/administer` garantizando en el servidor: (a) autenticación y autorización exclusiva para el rol `ENFERMERIA` (`CTL-006`, `RF-003`, `RF-035`), (b) validación estricta de entrada (`RF-018`, `CTL-008`), (c) cumplimiento estricto de la máquina de estados `prescription.status === 'VALIDADA'` y `dose.status === 'DISPENSADA'` (`INV-001` / `RN-001` / `CA-01`), y (d) verificación exacta del código QR de la pulsera contra `patient.qr_code` (`INV-005` / `RN-005` / `CA-05`).

#### Archivos exactos de NestJS y Prisma afectados

| Archivo | Rol en `INC-CR-1` |
|---|---|
| `apps/api/src/administrations/administrations.module.ts` | Declara el módulo NestJS, registra controlador, servicio, repositorio y validadores de dominio, e importa `PrismaModule` y `AuditModule`. |
| `apps/api/src/administrations/administrations.controller.ts` | Expone `POST /doses/:doseId/administer` protegido con `@UseGuards(JwtAuthGuard, RolesGuard)` y `@Roles(Role.ENFERMERIA)`. Valida `doseId` (UUID) y `AdministerDoseDto`. Devuelve HTTP `201` con `DoseAdministration`. |
| `apps/api/src/administrations/dto/administer-dose.dto.ts` | Esquema Zod / DTO conforme a `packages/shared/openapi.yaml` (`AdministerDoseRequest`: `scannedQrCode` string `minLength: 4`, `notes` opcional `maxLength: 500`, rechazo de propiedades no declaradas `CTL-008`). |
| `apps/api/src/administrations/validators/state-and-qr.validator.ts` | Funciones puras y deterministas para `INV-001` (`assertPrescriptionValidatedAndDoseDispensed`) e `INV-005` (`assertPatientQrMatches`). Sin efectos secundarios ni acceso a BD. |
| `apps/api/src/administrations/administrations.service.ts` | Orquesta el caso de uso base: carga contexto de dosis + prescripción + paciente, invoca `state-and-qr.validator`, registra intento bloqueado si falla una regla y persiste la administración base en `INC-CR-1`. |
| `apps/api/src/administrations/administrations.repository.ts` | Consultas parametrizadas Prisma para leer `ScheduledDose` (con `Prescription`, `Patient` y `Medication`) y persistir `DoseAdministration` + cambio de estado `ScheduledDose -> ADMINISTRADA`. |
| `apps/api/prisma/schema.prisma` | Definición de modelos `Patient` (`qr_code @unique`), `Prescription` (`PrescriptionStatus`), `ScheduledDose` (`DoseStatus`, FK `prescription_id`, FK `batch_id`) y `DoseAdministration` (`scanned_qr_code` obligatorio). |
| `apps/api/test/administrations/inc-1.spec.ts` | Suite unitaria obligatoria (`TC-110`, `TC-111`, `TC-112`) con dobles de prueba deterministas del repositorio. |

#### Especificación de precondiciones y postcondiciones (`INC-CR-1`)

- **Precondiciones:**
  1. Petición autenticada con JWT válido, sesión no revocada y `user.is_active === true` (`RF-001`, `RF-002`, `RF-005`).
  2. `user.role === 'ENFERMERIA'` (`CTL-006`, `RF-003`).
  3. `doseId` es UUID v4 válido y `body.scannedQrCode` es cadena no vacía con longitud `>= 4` (`RF-018`, `AdministerDoseRequest`).
  4. Existe `ScheduledDose` con `id === doseId` (si no existe → `404 Not Found`).
  5. **`INV-001` (`RN-001`):** `dose.prescription.status === 'VALIDADA'` **y** `dose.status === 'DISPENSADA'` **y** `dose.batch_id !== null`.
  6. **`INV-005` (`RN-005`):** `body.scannedQrCode.trim() === dose.patient.qr_code` (comparación exacta en servidor).
- **Postcondiciones (caso de éxito, HTTP `201 Created`):**
  1. Se crea exactamente 1 registro en `dose_administrations` con `scheduled_dose_id = doseId`, `patient_id = dose.patient_id`, `administered_by_id = user.id`, `scanned_qr_code = body.scannedQrCode`, `dose_mg = dose.dose_mg` y `administered_at = now_utc`.
  2. `scheduled_doses.status` cambia de `DISPENSADA` a `ADMINISTRADA`.
  3. La respuesta cumple el esquema `DoseAdministration` de `packages/shared/openapi.yaml`.
- **Postcondiciones (caso de rechazo):**
  1. Rol distinto de `ENFERMERIA` → HTTP `403 Forbidden`, `0` mutaciones en `scheduled_doses`/`dose_administrations` y evento `BLOQUEADO` en auditoría (`RF-035`).
  2. DTO inválido / QR ausente o `< 4` caracteres → HTTP `400 Bad Request` (`ErrorResponse` con `errorId`, `RF-019`).
  3. Violación de `INV-001` (prescripción en `BORRADOR`, `PRESCRITA`, `RECHAZADA`, `SUSPENDIDA`, `CANCELADA`, `COMPLETADA`, o dosis en `PROGRAMADA`, `OMITIDA`, `CANCELADA`) → HTTP `409 Conflict` indicando estado actual, `0` mutaciones y evento `BLOQUEADO` (`CA-01`).
  4. Violación de `INV-005` (`scannedQrCode !== patient.qr_code`) → HTTP `422 Unprocessable Entity` indicando discrepancia de paciente, `0` mutaciones y evento `BLOQUEADO` (`CA-05`).

#### Checklist de verificación por inspección Cleanroom (`INC-CR-1`)
*(Debe completarse y firmarse en revisión de caja clara antes de ejecutar `inc-1.spec.ts`.)*

- [ ] **CHK-CR1-01 (Separación de capas `RNF-011`):** `administrations.controller.ts` no importa `PrismaService`, no contiene lógica condicional de `RN-001`/`RN-005` y delega el 100 % de la decisión en `administrations.service.ts`.
- [ ] **CHK-CR1-02 (RBAC en servidor `CTL-006`):** El endpoint `POST /doses/:doseId/administer` declara explícitamente `@Roles(Role.ENFERMERIA)` y está cubierto por `JwtAuthGuard` + `RolesGuard`; ningún otro rol (`MEDICO`, `FARMACEUTICO`, `ADMINISTRADOR`, `AUDITOR`) puede alcanzar el servicio.
- [ ] **CHK-CR1-03 (Completitud de `INV-001`):** `assertPrescriptionValidatedAndDoseDispensed` verifica **ambas** condiciones (`prescription.status === 'VALIDADA'` **AND** `dose.status === 'DISPENSADA'` **AND** `dose.batchId !== null`), cubriendo los 6 estados inválidos de prescripción y los 4 estados inválidos de dosis sin ramas muertas ni *fall-through*.
- [ ] **CHK-CR1-04 (Exactitud de `INV-005`):** `assertPatientQrMatches` compara el QR recibido contra `patient.qrCode` obtenido desde BD (nunca contra un `patientId` enviado por el cliente), rechaza cadenas vacías/nulas y nunca omite la comprobación por flags de desarrollo.
- [ ] **CHK-CR1-05 (No fuga de información `RF-019`):** Todas las excepciones de dominio devuelven códigos de error semánticos consumidos por `AllExceptionsFilter` sin exponer SQL, trazas ni `qr_code` esperado del paciente en el mensaje de error.
- [ ] **CHK-CR1-06 (Determinismo de validación de entrada `CTL-008`):** `AdministerDoseDto` rechaza campos desconocidos (`forbidNonWhitelisted` / `z.strictObject`), impidiendo *mass assignment* de `doseMg`, `patientId` o `administeredById`.

#### Pruebas unitarias obligatorias (`INC-CR-1`)
- **`TC-110`:** Administración exitosa en flujo base (`CA-00`) y rechazo `403` para roles no autorizados (`MEDICO`, `FARMACEUTICO`, `ADMINISTRADOR`, `AUDITOR`). Estado: **`No ejecutado`**.
- **`TC-111`:** Rechazo exhaustivo de `INV-001` (`CA-01`) para todos los estados inválidos de prescripción (`BORRADOR`, `PRESCRITA`, `RECHAZADA`, `SUSPENDIDA`, `CANCELADA`, `COMPLETADA`) y dosis no `DISPENSADA` (`PROGRAMADA`, `OMITIDA`, `CANCELADA`). Estado: **`No ejecutado`**.
- **`TC-112`:** Rechazo de `INV-005` (`CA-05`) ante QR de otro paciente, QR inexistente/inválido o campo `scannedQrCode` vacío/ausente. Estado: **`No ejecutado`**.

#### Criterio de promoción a `INC-CR-2` (`tag inc-1`)
1. `CHK-CR1-01` a `CHK-CR1-06` verificados al 100 % por inspección de caja clara sin hallazgos bloqueantes abiertos.
2. `TC-110`, `TC-111` y `TC-112` en estado `Pasa` (`0` fallos) y contrato alineado con `packages/shared/openapi.yaml`.
3. `0` defectos críticos/altos abiertos en `INC-CR-1`; se emite el tag **`inc-1`** sobre el commit verificado.

---

### 2.2 `INC-CR-2` (`tag inc-2`) — Seguridad clínica: `INV-002` (`RN-002`) e `INV-003` (`RN-003`)

#### Objetivo del incremento
Incorporar al núcleo `POST /doses/{doseId}/administer` las dos reglas clínicas de seguridad del paciente que requieren evaluación en tiempo real contra el estado vigente de BD en el instante de administrar: (a) bloqueo por alergia al principio activo (`INV-002` / `RN-002` / `CA-02`), incluso si la alergia fue registrada después de la validación farmacéutica `PN-03`, y (b) bloqueo por exceso de dosis máxima diaria acumulada en ventana móvil de 24 horas (`INV-003` / `RN-003` / `CA-03`), permitiendo exactamente la igualdad (`acumulado + dosis_actual <= max_daily_dose_mg`).

#### Archivos exactos de NestJS y Prisma afectados

| Archivo | Rol en `INC-CR-2` |
|---|---|
| `apps/api/src/administrations/validators/allergy.validator.ts` | Normalización canónica del principio activo (trim, minúsculas, sin diacríticos) y función pura `assertNoActiveAllergy(patientAllergies, medicationActiveIngredient)` para `INV-002`. |
| `apps/api/src/administrations/validators/daily-dose-limit.validator.ts` | Función pura con aritmética decimal exacta (sin errores de punto flotante binario, usando `Prisma.Decimal` o miligramos enteros escalados) `assertDailyDoseWithinLimit(administeredLast24hMg, currentDoseMg, maxDailyDoseMg)` para `INV-003`. |
| `apps/api/src/administrations/administrations.repository.ts` | Agrega dos consultas parametrizadas: (1) `findAllergiesByPatientAndIngredient(tx, patientId, normalizedIngredient)` y (2) `sumAdministeredDoseLast24h(tx, patientId, normalizedIngredient, referenceNowUtc)` haciendo join `dose_administrations -> scheduled_doses -> prescriptions -> medications` en el intervalo `[referenceNowUtc - 24h, referenceNowUtc]`. |
| `apps/api/src/administrations/administrations.service.ts` | Integra `INV-002` e `INV-003` en secuencia determinista después de `INV-001` e `INV-005`, auditando cada bloqueo con detalle clínico seguro (principio activo o acumulado vs. máximo). |
| `apps/api/prisma/schema.prisma` | Asegura índices `uq_allergies_patient_ingredient (patient_id, active_ingredient)` en `allergies` e `idx_dose_admin_patient_time (patient_id, administered_at)` en `dose_administrations`, más `CHECK (dose_mg > 0)` y `CHECK (max_daily_dose_mg > 0)`. |
| `apps/api/test/administrations/inc-2.spec.ts` | Suite unitaria obligatoria (`TC-113`, `TC-114`, `TC-115`) cubriendo alergias sobrevenidas, acumulación multi-prescripción y valores frontera de 24 h. |

#### Especificación de precondiciones y postcondiciones (`INC-CR-2`)

- **Precondiciones adicionales a `INC-CR-1`:**
  1. **`INV-002` (`RN-002`):** No existe fila en `allergies` con `patient_id === dose.patient_id` y `normalize(active_ingredient) === normalize(dose.prescription.medication.active_ingredient)`.
  2. **`INV-003` (`RN-003`):** Sea `T_now` la marca temporal UTC del servidor al evaluar la transacción y `S_24h` la suma de `da.dose_mg` de todas las filas en `dose_administrations` del mismo `patient_id` cuyo medicamento comparte el mismo `normalize(active_ingredient)` y cumple `da.administered_at > T_now - 24h` (y `<= T_now`), abarcando **todas** las prescripciones del paciente (activas, completadas o suspendidas). Debe cumplirse:
     $$S_{24\text{h}} + \text{dose.dose\_mg} \le \text{medication.max\_daily\_dose\_mg}$$
- **Postcondiciones (caso de éxito, HTTP `201 Created`):**
  1. Se mantienen todas las postcondiciones de `INC-CR-1`, habiendo verificado en servidor ausencia de alergia y cumplimiento del límite de 24 h.
- **Postcondiciones (caso de rechazo):**
  1. Violación de `INV-002` → HTTP `422 Unprocessable Entity` (`code: 'ALLERGY_BLOCKED'`), el mensaje identifica el principio activo bloqueado (`CA-02`), `0` mutaciones en `scheduled_doses`/`dose_administrations` y evento `BLOQUEADO` en `audit_logs`.
  2. Violación de `INV-003` → HTTP `422 Unprocessable Entity` (`code: 'MAX_DAILY_DOSE_EXCEEDED'`), la respuesta informa `accumulatedMg`, `attemptedDoseMg` y `maxDailyDoseMg` (`CA-03`), `0` mutaciones y evento `BLOQUEADO` en `audit_logs`.

#### Checklist de verificación por inspección Cleanroom (`INC-CR-2`)
*(Revisión formal de caja clara obligatoria antes de ejecutar `inc-2.spec.ts`.)*

- [ ] **CHK-CR2-01 (Re-evaluación obligatoria en `PN-05`):** La verificación de alergias consulta la tabla `allergies` en el momento de administrar y **no** confía en que la prescripción haya pasado `PN-03` anteriormente (cubre alergias registradas tras la validación, `CA-02`).
- [ ] **CHK-CR2-02 (Normalización homogénea de principio activo):** La función de normalización aplicada en `allergy.validator.ts` coincide exactamente con la usada al persistir `Allergy` y `Medication` (trim + minúsculas + remoción de acentos), evitando falsos negativos por mayúsculas o tildes.
- [ ] **CHK-CR2-03 (Cobertura multi-prescripción en `INV-003`):** La consulta `sumAdministeredDoseLast24h` agrupa por `(patient_id, active_ingredient)` sin filtrar por `prescription_id`, sumando todas las administraciones reales del paciente para ese principio activo en las últimas 24 h.
- [ ] **CHK-CR2-04 (Frontera exacta y precisión aritmética):** La condición de bloqueo usa comparación estricta `>` (`S_24h + dosis_actual > max_daily_dose_mg`), de modo que la igualdad exacta está permitida (`CA-03`). El cálculo usa `Decimal` exacto y nunca aritmética binaria `Number` susceptible a errores como `0.1 + 0.2 > 0.3`.
- [ ] **CHK-CR2-05 (Reloj único del servidor):** El límite inferior `T_now - 24h` se calcula exclusivamente con el reloj UTC del servidor/PostgreSQL, nunca con timestamps enviados por el cliente Web o Móvil.
- [ ] **CHK-CR2-06 (No regresión de `INC-CR-1`):** El orden de validación mantiene intactas `CTL-006`, `INV-001` e `INV-005` antes de mutar cualquier registro.

#### Pruebas unitarias obligatorias (`INC-CR-2`)
- **`TC-113`:** Bloqueo por alergia (`INV-002` / `CA-02`), incluyendo paciente con alergia registrada después de `PN-03` y variaciones de mayúsculas/acentos en el principio activo. Estado: **`No ejecutado`**.
- **`TC-114`:** Frontera exacta de dosis máxima diaria (`INV-003` / `CA-03`): permite `S_24h + dosis_actual === max_daily_dose_mg` y excluye correctamente administraciones con antigüedad `> 24 h`. Estado: **`No ejecutado`**.
- **`TC-115`:** Bloqueo por exceso de dosis máxima diaria (`INV-003` / `CA-03`) acumulando administraciones previas de **dos prescripciones distintas** del mismo principio activo dentro de las últimas 24 h. Estado: **`No ejecutado`**.

#### Criterio de promoción a `INC-CR-3` (`tag inc-2`)
1. `CHK-CR2-01` a `CHK-CR2-06` aprobados al 100 % en inspección de caja clara.
2. `TC-110` a `TC-115` (regresión de `INC-CR-1` + pruebas nuevas de `INC-CR-2`) en estado `Pasa` (`0` fallos).
3. `0` defectos críticos/altos abiertos; se emite el tag **`inc-2`** sobre el commit verificado.

---

### 2.3 `INC-CR-3` (`tag inc-3`) — Concurrencia (`INV-004`), atomicidad y auditoría (`INV-006`), cierre `COMPLETADA` y contrato offline (`RNF-015`)

#### Objetivo del incremento
Cerrar el módulo crítico Cleanroom blindando la integridad transaccional y de concurrencia bajo fallos reales (`FAL-001`, `FAL-002`, `FAL-004`, `FAL-005`, `FAL-006`):
1. **`INV-004` (`RN-004`, `CA-04`, `RNF-003`):** bloqueo pesimista `SELECT ... FROM scheduled_doses WHERE id = $1 FOR UPDATE` + restricción física `UNIQUE(scheduled_dose_id)` contra doble administración, solicitudes simultáneas y reintentos tras caída (`RNF-013`, `RNF-205`).
2. **`INV-006` (`RN-006`, `CA-06`, `RF-020`):** escritura atómica de `AuditLog`, `DoseAdministration` y actualización de `ScheduledDose` dentro de la misma `prisma.$transaction`, con rollback completo ante cualquier fallo de auditoría (`FAL-005`).
3. **Cierre automático de prescripción (`Procesos_v1.md` §PN-05 paso 7):** dentro de la misma transacción, si tras marcar la dosis actual como `ADMINISTRADA` no quedan dosis en estado `PROGRAMADA` ni `DISPENSADA` para esa prescripción, actualizar `prescriptions.status` de `VALIDADA` a `COMPLETADA`.
4. **Contrato de bloqueo offline (`RNF-015`, `CTL-015`, `FAL-004`):** formalizar la frontera entre `apps/mobile` (caché solo lectura con `lastSyncedAt` y bloqueo del botón de confirmar sin conectividad) y el servidor (rechazo seguro de peticiones obsoletas o duplicadas tras reconexión).

#### Archivos exactos de NestJS, Prisma y Móvil afectados

| Archivo | Rol en `INC-CR-3` |
|---|---|
| `apps/api/src/administrations/administrations.repository.ts` | Implementa `lockDoseForUpdate(tx, doseId)` vía `tx.$queryRaw` parametrizado (`SELECT ... FROM scheduled_doses WHERE id = $1::uuid FOR UPDATE`), `countRemainingPendingDoses(tx, prescriptionId)` y `markPrescriptionCompleted(tx, prescriptionId)`. |
| `apps/api/src/administrations/administrations.service.ts` | Envuelve el flujo completo de `administerDose` en una única `prisma.$transaction(async (tx) => ...)`: bloqueo de fila → `INV-001` → `INV-005` → `INV-002` → `INV-003` → inserción `AuditLog` (`EXITO`) → inserción `DoseAdministration` (`audit_log_id`) → actualización `ScheduledDose` (`ADMINISTRADA`, `version + 1`) → cierre automático a `COMPLETADA` si `remaining === 0`. Captura violación Prisma `P2002` (`UNIQUE(scheduled_dose_id)`) como `409 Conflict` auditado. |
| `apps/api/src/audit/audit.repository.ts` | Expone `createInTransaction(tx, payload)` (dentro de `$transaction` para `EXITO`) y `createIndependent(payload)` (fuera de la transacción revertida para registrar intentos `BLOQUEADO`/`ERROR`). Sin métodos `update` ni `delete` (`CTL-011`). |
| `apps/api/prisma/schema.prisma` | Garantiza `@unique` en `DoseAdministration.scheduledDoseId`, relación obligatoria `auditLogId String @db.Uuid` hacia `AuditLog` (`NOT NULL`), y columna `version Int @default(1)` en `ScheduledDose`. |
| `db/migrations/<timestamp>_cleanroom_constraints/migration.sql` | Migración SQL física con `UNIQUE (scheduled_dose_id)`, `CHECK (status <> 'DISPENSADA' OR batch_id IS NOT NULL)`, `CHECK (dose_mg > 0)`, `CHECK (max_daily_dose_mg > 0)` y restricción de privilegios *append-only* (`INSERT`, `SELECT`) sobre `audit_logs`. |
| `apps/mobile/src/features/doses/offline-guard.ts` *(contrato cliente `RNF-015`)* | Módulo de guardia de conectividad en Expo: persiste lista solo lectura con `lastSyncedAt`, muestra alerta de antigüedad, bloquea la invocación a `POST /doses/{doseId}/administer` sin red y exige refrescar `GET /doses/pending` al reconectar. |
| `apps/api/test/administrations/inc-3.spec.ts` | Suite unitaria/transaccional obligatoria (`TC-116`, `TC-117`, `TC-118`) cubriendo concurrencia/duplicidad, fallo inyectado de auditoría (`CA-06`), cierre automático `COMPLETADA` y contrato offline `RNF-015`. |

#### Especificación de precondiciones y postcondiciones (`INC-CR-3`)

- **Precondiciones adicionales a `INC-CR-1` e `INC-CR-2`:**
  1. **`INV-004` (`RN-004`):** Al adquirir el bloqueo `SELECT ... FOR UPDATE` sobre `scheduled_doses(id = doseId)`, la fila continúa en estado `DISPENSADA` y no existe registro previo en `dose_administrations` con `scheduled_dose_id = doseId`.
  2. **`INV-006` (`RN-006`):** El servicio de auditoría `audit_logs` está disponible para insertar dentro del mismo contexto transaccional `tx` y devolver el `audit_log_id` (`NOT NULL`).
  3. **Contrato offline (`RNF-015`):** El cliente móvil solo permite invocar `POST /doses/{doseId}/administer` con conectividad activa verificada y lista sincronizada; no encola escrituras locales ni envía confirmaciones diferidas.
- **Postcondiciones (caso de éxito, HTTP `201 Created`):**
  1. En un único `COMMIT` atómico existen: (a) 1 fila `AuditLog` con `result = 'EXITO'`, (b) 1 fila `DoseAdministration` referenciando ese `audit_log_id`, y (c) `ScheduledDose` en estado `ADMINISTRADA` con `version` incrementada.
  2. Si `COUNT(scheduled_doses WHERE prescription_id = P AND status IN ('PROGRAMADA', 'DISPENSADA')) === 0`, entonces `prescriptions.status` queda en `COMPLETADA` dentro del mismo `COMMIT`; si aún existen dosis pendientes (`> 0`), la prescripción permanece en `VALIDADA`.
- **Postcondiciones (caso de rechazo o fallo):**
  1. **`INV-004` (dosis ya `ADMINISTRADA` o colisión `P2002` en concurrencia/reintento):** exactamente `1` solicitud triunfa (`201`) y las demás reciben HTTP `409 Conflict` (`code: 'DOSE_ALREADY_ADMINISTERED'`, mensaje «dosis ya administrada», `CA-04`), manteniendo `1` sola fila en `dose_administrations` y auditando cada intento rechazado con `result = 'BLOQUEADO'`.
  2. **`INV-006` (fallo al escribir `audit_logs` dentro de `$transaction`):** PostgreSQL ejecuta `ROLLBACK` total (`CA-06`, `RF-020`), `scheduled_doses.status` permanece `DISPENSADA`, `dose_administrations` tiene `0` filas para `doseId`, la prescripción no cambia a `COMPLETADA` y la API responde HTTP `500` con `ErrorResponse` (`errorId`, sin trazas SQL, `RF-019`).
  3. **Pérdida de red en móvil (`RNF-015`):** el cliente bloquea el botón de confirmar y mantiene la vista en solo lectura con `lastSyncedAt`; si la red cae durante el vuelo de una petición ya enviada y el usuario reintenta tras reconectar, `INV-004` garantiza `0` duplicados (`RNF-013`, `RNF-205`).

#### Checklist de verificación por inspección Cleanroom (`INC-CR-3`)
*(Revisión formal de caja clara obligatoria antes de ejecutar `inc-3.spec.ts`.)*

- [ ] **CHK-CR3-01 (Bloqueo previo a lectura de reglas):** `SELECT ... FOR UPDATE` sobre `scheduled_doses` es la **primera** sentencia dentro de `prisma.$transaction`, antes de evaluar `INV-001`, `INV-002`, `INV-003`, `INV-004` e `INV-005`, eliminando ventanas *TOCTOU* (*time-of-check to time-of-use*).
- [ ] **CHK-CR3-02 (Doble defensa contra concurrencia `INV-004`):** Coexisten el bloqueo pesimista `FOR UPDATE` en aplicación y la restricción física `UNIQUE(scheduled_dose_id)` en PostgreSQL; cualquier error `P2002` se traduce a `409 Conflict` controlado y nunca a `500`.
- [ ] **CHK-CR3-03 (Atomicidad estricta de `INV-006`):** La creación de `AuditLog` (`EXITO`), `DoseAdministration` (`audit_log_id NOT NULL`), actualización de `ScheduledDose` y cierre opcional de `Prescription` usan el mismo cliente transaccional `tx` (nunca `this.prisma` fuera de `tx`).
- [ ] **CHK-CR3-04 (Auditoría de bloqueos fuera de la transacción revertida):** Cuando una regla `RN-001`..`RN-005` rechaza la operación y la transacción principal no hace commit, el evento `BLOQUEADO` se registra mediante `AuditRepository.createIndependent` para que el rastro del intento bloqueado no se pierda con el rollback.
- [ ] **CHK-CR3-05 (Condición exacta de cierre `COMPLETADA`):** La transición `VALIDADA -> COMPLETADA` ocurre solo cuando el conteo de dosis en estados `PROGRAMADA` o `DISPENSADA` es exactamente `0` dentro de `tx` (dosis `OMITIDA` o `ADMINISTRADA` no bloquean el cierre; si queda al menos una `PROGRAMADA` o `DISPENSADA`, permanece `VALIDADA`).
- [ ] **CHK-CR3-06 (Integridad *append-only* de `audit_logs`):** Ningún método del repositorio ni migración habilita `UPDATE` o `DELETE` sobre `audit_logs` (`CTL-011`).
- [ ] **CHK-CR3-07 (Contrato offline `RNF-015`):** En `apps/mobile`, no existe cola offline de mutaciones para `PN-05`; sin red la acción de confirmar está deshabilitada y muestra `lastSyncedAt`, y al reconectar se fuerza recarga de `GET /doses/pending`.

#### Pruebas unitarias obligatorias (`INC-CR-3`)
- **`TC-116`:** Bloqueo de doble administración y concurrencia (`INV-004` / `CA-04`): dosis ya `ADMINISTRADA` y simulación de llamadas concurrentes/colisión `P2002` producen `1` registro en `dose_administrations` y `409 Conflict` auditado en el resto. Estado: **`No ejecutado`**.
- **`TC-117`:** Rollback atómico por fallo de auditoría (`INV-006` / `CA-06` / `FAL-005`): al inyectar excepción en `audit_logs`, la transacción revierte por completo (`ScheduledDose` sigue `DISPENSADA`, `0` filas en `dose_administrations`, respuesta `500` sanitizada con `errorId`). Estado: **`No ejecutado`**.
- **`TC-118`:** Cierre automático de prescripción a `COMPLETADA` (solo al administrar la última dosis pendiente, manteniendo `VALIDADA` cuando restan dosis) y verificación del contrato offline móvil (`RNF-015`: bloqueo de confirmación sin red + refresco obligatorio al reconectar). Estado: **`No ejecutado`**.

#### Criterio de cierre del módulo Cleanroom y promoción a `v1.0.0` (`tag inc-3`)
1. `CHK-CR3-01` a `CHK-CR3-07` aprobados al 100 % en inspección de caja clara.
2. Suite completa `TC-110` a `TC-118` en estado `Pasa` (`0` fallos).
3. Verificación de restricciones físicas en migración PostgreSQL (`UNIQUE`, `CHECK`, `NOT NULL`, *append-only*) y preparación para pruebas de inyección de fallos (`TC-101`, `TC-102`, `TC-104`, `TC-105`, `TC-106`) y carga `k6` (`RNF-204`).
4. `0` defectos críticos/altos abiertos; se emite el tag **`inc-3`** y el módulo `administrations` queda listo para integrarse en la línea base `v1.0.0`.

---

## 3. Catálogo consolidado de pruebas unitarias Cleanroom (`TC-110` a `TC-118`)

Rango `TC-100..199` asignado a Germán según `Convencion_IDs.md` §2 (`TC-101` a `TC-108` corresponden a inyección de fallos en `Plan_Inyeccion_Fallos_v1.md`; `TC-110` a `TC-118` corresponden a verificación unitaria Cleanroom de `PN-05`):

| ID Caso | Incremento | Regla / Invariante | Escenario verificado | Resultado esperado | Estado | Evidencia prevista |
|---|---|---|---|---|---|---|
| `TC-110` | `INC-CR-1` | `RF-003`, `RF-014`, `CA-00`, `CTL-006` | Flujo feliz base (`ENFERMERIA`) y rechazo RBAC para los otros 4 roles | `201` para `ENFERMERIA`; `403` sin mutar BD + auditoría (`RF-035`) para otros roles | `No ejecutado` | `Sin dato` (prevista: `EVI-PRU-110` en `inc-1`) |
| `TC-111` | `INC-CR-1` | `INV-001` / `RN-001` (`CA-01`) | Prescripción en estados no `VALIDADA` (6 estados) o dosis no `DISPENSADA` (3 estados) | `409 Conflict`, dosis intacta, evento `BLOQUEADO` en auditoría | `No ejecutado` | `Sin dato` (prevista: `EVI-PRU-111` en `inc-1`) |
| `TC-112` | `INC-CR-1` | `INV-005` / `RN-005` (`CA-05`) | QR de otro paciente, QR inexistente o `scannedQrCode` vacío/ausente | `422` (QR distinto) / `400` (ausente/corto), `0` mutaciones, evento `BLOQUEADO` | `No ejecutado` | `Sin dato` (prevista: `EVI-PRU-112` en `inc-1`) |
| `TC-113` | `INC-CR-2` | `INV-002` / `RN-002` (`CA-02`) | Paciente con alergia al principio activo (registrada tras `PN-03` y con distinta capitalización/acentos) | `422` (`ALLERGY_BLOCKED`), muestra principio activo, `0` mutaciones, evento `BLOQUEADO` | `No ejecutado` | `Sin dato` (prevista: `EVI-PRU-113` en `inc-2`) |
| `TC-114` | `INC-CR-2` | `INV-003` / `RN-003` (`CA-03`) | Frontera exacta `S_24h + actual === max_daily_dose_mg` y exclusión de dosis `> 24 h` | `201 Created` permitido en igualdad exacta y fuera de ventana de 24 h | `No ejecutado` | `Sin dato` (prevista: `EVI-PRU-114` en `inc-2`) |
| `TC-115` | `INC-CR-2` | `INV-003` / `RN-003` (`CA-03`) | Exceso de dosis máxima diaria sumando 2 prescripciones distintas del mismo principio activo en 24 h | `422` (`MAX_DAILY_DOSE_EXCEEDED`) con acumulado y máximo, `0` mutaciones, evento `BLOQUEADO` | `No ejecutado` | `Sin dato` (prevista: `EVI-PRU-115` en `inc-2`) |
| `TC-116` | `INC-CR-3` | `INV-004` / `RN-004` (`CA-04`) | Dosis ya `ADMINISTRADA` y solicitudes concurrentes simultáneas / colisión `P2002` | `1` éxito (`201`), resto `409 Conflict` («dosis ya administrada») + auditoría `BLOQUEADO` | `No ejecutado` | `Sin dato` (prevista: `EVI-PRU-116` en `inc-3`) |
| `TC-117` | `INC-CR-3` | `INV-006` / `RN-006` (`CA-06`) | Fallo inyectado al insertar en `audit_logs` dentro de `prisma.$transaction` | `ROLLBACK` completo, dosis permanece `DISPENSADA`, `0` registros en `dose_administrations`, `500` con `errorId` | `No ejecutado` | `Sin dato` (prevista: `EVI-PRU-117` en `inc-3`) |
| `TC-118` | `INC-CR-3` | `Procesos_v1` §PN-05, `RNF-015` | Cierre automático a `COMPLETADA` solo en última dosis pendiente + bloqueo offline móvil | `VALIDADA -> COMPLETADA` solo cuando pendientes = `0`; sin red botón bloqueado + `lastSyncedAt` | `No ejecutado` | `Sin dato` (prevista: `EVI-PRU-118` en `inc-3`) |

---

## 4. Tabla de trazabilidad `INC-CR → ESP/INV → CTL → Restricción BD → Pruebas previstas`

| Incremento (Tag) | Especificación / Invariante | Requisitos / Reglas / CA | Controles de seguridad (`CTL`) | Restricción física BD (`Modelo_Datos_v1.md`) | Escenario fallo (`FAL`) | Pruebas previstas (Unitarias / Integración / Seguridad) |
|---|---|---|---|---|---|---|
| **`INC-CR-1`** (`inc-1`) | `ESP-001`, `INV-001` | `RF-014`, `RN-001`, `CA-01` | `CTL-005` | FKs `scheduled_doses.prescription_id`, `scheduled_doses.batch_id` + `CHECK (status <> 'DISPENSADA' OR batch_id IS NOT NULL)` | — | `TC-111`, `TC-209` (`CA-01`), `TC-214` · `No ejecutado` |
| **`INC-CR-1`** (`inc-1`) | `ESP-005`, `INV-005` | `RF-014`, `RN-005`, `CA-05` | `CTL-001` | `UNIQUE (qr_code)` y `NOT NULL` en `patients.qr_code`; `scanned_qr_code NOT NULL` en `dose_administrations` | — | `TC-112`, `TC-209` (`CA-05`) · `No ejecutado` |
| **`INC-CR-1`** (`inc-1`) | Base `PN-05` (`CA-00`) | `RF-003`, `RF-014`, `RF-018`, `RF-019`, `RF-035` | `CTL-006`, `CTL-008` | `users.role` (`Role`), `users.is_active` | — | `TC-110`, `TC-201`, `TC-205`, `TC-206` · `No ejecutado` |
| **`INC-CR-2`** (`inc-2`) | `ESP-002`, `INV-002` | `RF-007`, `RF-014`, `RN-002`, `CA-02` | `CTL-003` | `UNIQUE (patient_id, active_ingredient)` + índice `uq_allergies_patient_ingredient` en `allergies` | — | `TC-113`, `TC-209` (`CA-02`) · `No ejecutado` |
| **`INC-CR-2`** (`inc-2`) | `ESP-003`, `INV-003` | `RF-014`, `RN-003`, `CA-03` | `CTL-004` | `CHECK (dose_mg > 0)`, `CHECK (max_daily_dose_mg > 0)` + índice `idx_dose_admin_patient_time (patient_id, administered_at)` | — | `TC-114`, `TC-115`, `TC-209` (`CA-03`) · `No ejecutado` |
| **`INC-CR-3`** (`inc-3`) | `ESP-004`, `INV-004` | `RF-014`, `RF-020`, `RN-004`, `CA-04`, `RNF-003`, `RNF-013`, `RNF-205` | `CTL-002` | `UNIQUE (scheduled_dose_id)` en `dose_administrations` + `version` en `scheduled_doses` + `SELECT ... FOR UPDATE` | `FAL-001`, `FAL-002`, `FAL-006` | `TC-116`, `TC-101`, `TC-102`, `TC-106`, `TC-209` (`CA-04`) · `No ejecutado` |
| **`INC-CR-3`** (`inc-3`) | `ESP-006`, `INV-006` | `RF-014`, `RF-020`, `RF-021`, `RN-006`, `CA-06`, `RNF-205` | `CTL-011` | `audit_log_id UUID NOT NULL REFERENCES audit_logs(id)` + permisos *append-only* (`INSERT`/`SELECT`) en `audit_logs` | `FAL-005` | `TC-117`, `TC-105`, `TC-207`, `TC-209` (`CA-06`) · `No ejecutado` |
| **`INC-CR-3`** (`inc-3`) | Cierre `PN-05` + Offline | `RF-014`, `Procesos_v1` §PN-05, `RNF-015`, `RNF-013` | `CTL-015` | Integridad referencial `scheduled_doses.prescription_id -> prescriptions.id` + `UNIQUE (scheduled_dose_id)` | `FAL-004` | `TC-118`, `TC-104`, `TC-211` · `No ejecutado` |

---

## 5. Qué no se pudo verificar en esta versión

1. **Alineación nominal con `docs/05_especificacion/` (`CI-402`):** Los archivos de especificaciones formales (`ESP-001`..`ESP-006` e `INV-001`..`INV-006`, dueño: Juan) aún no existen en el repositorio al redactar este plan. Se asumió correspondencia 1:1 con `RN-001`..`RN-006`; debe verificarse contra `CI-402` antes de cerrar `lb-esp-1.0`.
2. **Código, migraciones y ejecución de pruebas (`TC-110` a `TC-118`):** `apps/api/` y `db/migrations/` aún no están implementados, por lo que no se ha ejecutado ninguna inspección sobre código fuente real ni prueba automatizada (`Estado: No ejecutado`, `Evidencia: Sin dato`).
3. **Valores numéricos del catálogo sintético (`max_daily_dose_mg`):** Siguen pendientes de cierre entre Juan y Germán (`Requisitos_v1.md` §6, `Modelo_Datos_v1.md` §3); los casos `TC-114` y `TC-115` usarán los valores sintéticos definitivos cuando el catálogo quede aprobado.
4. **Cálculo de densidad de defectos `MET-009` (`DEF/KLOC`):** Solo podrá medirse con `cloc` e Issues `defecto` una vez cerrada la línea base `v1.0.0` (`Sin dato` en esta versión).
