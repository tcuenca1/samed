# Modelo de datos de SAMed

ID: `CI-105` · Versión: `v1` · Fecha: `2026-12-15` · Estado: `Propuesto` · Motor: `PostgreSQL 16` · ORM: `Prisma` · Datos 100 % sintéticos

Fuentes: `docs/01_sistema/Requisitos_v1.md`, `docs/01_sistema/Procesos_v1.md`, `docs/01_sistema/Arquitectura_v1.md` (`CI-104`).

---

## 1. Diagrama Entidad-Relación (ER)

```mermaid
erDiagram
    User {
        uuid id PK
        string username UK
        string password_hash
        string full_name
        Role role
        boolean is_active
        timestamp created_at
        timestamp updated_at
    }

    RefreshToken {
        uuid id PK
        uuid user_id FK
        string token_hash UK
        timestamp expires_at
        timestamp revoked_at
        timestamp created_at
    }

    Patient {
        uuid id PK
        string document_number UK
        string qr_code UK
        string full_name
        date birth_date
        string ward
        string bed
        boolean no_known_allergies
        uuid admitted_by_id FK
        timestamp created_at
        timestamp updated_at
    }

    Allergy {
        uuid id PK
        uuid patient_id FK
        string active_ingredient
        string severity
        string notes
        uuid recorded_by_id FK
        timestamp created_at
    }

    Medication {
        uuid id PK
        string code UK
        string name
        string active_ingredient
        decimal max_daily_dose_mg
        string unit
        boolean is_active
        timestamp created_at
    }

    Prescription {
        uuid id PK
        uuid patient_id FK
        uuid medication_id FK
        uuid prescribed_by_id FK
        uuid validated_by_id FK
        PrescriptionStatus status
        decimal dose_mg
        string route
        int frequency_hours
        int duration_days
        string rejection_reason
        string suspension_reason
        boolean interactions_checked
        boolean manual_review_confirmed
        string manual_review_notes
        timestamp emitted_at
        timestamp validated_at
        timestamp suspended_at
        timestamp created_at
        timestamp updated_at
    }

    MedicationBatch {
        uuid id PK
        uuid medication_id FK
        string lot_number
        int quantity_initial
        int quantity_available
        date expiration_date
        uuid registered_by_id FK
        timestamp created_at
        timestamp updated_at
    }

    ScheduledDose {
        uuid id PK
        uuid prescription_id FK
        uuid patient_id FK
        uuid batch_id FK
        uuid dispensed_by_id FK
        uuid omitted_by_id FK
        DoseStatus status
        decimal dose_mg
        timestamp scheduled_at
        timestamp dispensed_at
        timestamp omitted_at
        string omission_reason
        int version
        timestamp created_at
        timestamp updated_at
    }

    DoseAdministration {
        uuid id PK
        uuid scheduled_dose_id FK "UK"
        uuid patient_id FK
        uuid administered_by_id FK
        uuid audit_log_id FK "NOT NULL"
        string scanned_qr_code
        decimal dose_mg
        timestamp administered_at
        string notes
    }

    AuditLog {
        uuid id PK
        uuid user_id FK
        uuid patient_id FK
        string action
        string entity_type
        string entity_id
        AuditResult result
        string reason
        jsonb metadata
        timestamp occurred_at
    }

    Alert {
        uuid id PK
        uuid scheduled_dose_id FK
        uuid patient_id FK
        AlertType type
        boolean notify_pharmacy
        boolean is_resolved
        timestamp triggered_at
        timestamp resolved_at
    }

    User ||--o{ RefreshToken : "posee sesiones"
    User ||--o{ Patient : "admite"
    User ||--o{ Allergy : "registra"
    User ||--o{ Prescription : "prescribe"
    User ||--o{ Prescription : "valida o rechaza"
    User ||--o{ MedicationBatch : "registra lote"
    User ||--o{ ScheduledDose : "dispensa u omite"
    User ||--o{ DoseAdministration : "administra"
    User ||--o{ AuditLog : "ejecuta"

    Patient ||--o{ Allergy : "tiene"
    Patient ||--o{ Prescription : "recibe"
    Patient ||--o{ ScheduledDose : "tiene programadas"
    Patient ||--o{ DoseAdministration : "recibe dosis"
    Patient ||--o{ Alert : "genera"
    Patient ||--o{ AuditLog : "afectado en"

    Medication ||--o{ Prescription : "prescrito en"
    Medication ||--o{ MedicationBatch : "stock en lotes"

    Prescription ||--o{ ScheduledDose : "genera"
    MedicationBatch ||--o{ ScheduledDose : "dispensa"

    ScheduledDose ||--o| DoseAdministration : "se administra 0..1"
    ScheduledDose ||--o{ Alert : "origina"
    AuditLog ||--o| DoseAdministration : "respalda RN-006"
```

---

## 2. Enums oficiales (alineados con `Procesos_v1.md`)

| Enum | Valores exactos | Uso / Trazabilidad |
|---|---|---|
| `Role` | `MEDICO`, `FARMACEUTICO`, `ENFERMERIA`, `ADMINISTRADOR`, `AUDITOR` | Control de acceso por rol en servidor (`RF-003`, `RF-004`, `RNF-002`). |
| `PrescriptionStatus` | `BORRADOR`, `PRESCRITA`, `VALIDADA`, `RECHAZADA`, `CANCELADA`, `SUSPENDIDA`, `COMPLETADA` | Ciclo de vida de prescripción (`Procesos_v1.md` §0, `PN-02`, `PN-03`, `RF-008`, `RF-009`, `RF-016`). |
| `DoseStatus` | `PROGRAMADA`, `DISPENSADA`, `ADMINISTRADA`, `OMITIDA`, `CANCELADA` | Ciclo de vida de dosis (`Procesos_v1.md` §0, `PN-03`, `PN-04`, `PN-05`, `RF-011`, `RF-013`..`RF-016`). |
| `AlertType` | `PROXIMA`, `ATRASADA`, `ATRASADA_SIN_DISPENSAR` | Alertas de `PN-06` (`RF-026`, `RF-027`). "Atrasada" se representa como alerta/marca, nunca como estado de dosis. |
| `AuditResult` | `EXITO`, `BLOQUEADO`, `ERROR` | Resultado de cada evento en `AuditLog` (`RF-021`, `CA-01`..`CA-06`). |

---

## 3. Descripción de entidades principales

| Entidad (tabla SQL) | Propósito | Campos clave y notas |
|---|---|---|
| `User` (`users`) | Usuarios del sistema y su estado de habilitación (`RF-001`, `RF-004`, `RF-005`). | `username` único, `password_hash` (bcrypt/argon2), `role`, `is_active`. |
| `RefreshToken` (`refresh_tokens`) | Control de sesiones activas y revocación inmediata al cerrar sesión (`RF-002`) o desactivar usuario (`RF-005`). | `token_hash` único, `expires_at`, `revoked_at` (si no es nulo, la sesión es inválida y la API responde `401`). |
| `Patient` (`patients`) | Ficha de admisión sintética del paciente (`PN-01`, `RF-006`, `RF-023`). | `document_number` único, `qr_code` único (impreso en pulsera, `RN-005`), `no_known_allergies`. |
| `Allergy` (`allergies`) | Alergias a principios activos registradas por el Médico (`RF-007`, `RN-002`). | `patient_id`, `active_ingredient` normalizado (minúsculas/sin acentos en servidor para coincidencia exacta `RN-002`). |
| `Medication` (`medications`) | Catálogo sintético de medicamentos con dosis máxima diaria (`RN-003`). | `code` único, `active_ingredient`, `max_daily_dose_mg` (`> 0`). Nota: los valores numéricos del catálogo sintético están pendientes de cierre (Juan con Germán). |
| `Prescription` (`prescriptions`) | Orden médica y trazabilidad de validación/rechazo/suspensión (`PN-02`, `PN-03`). | `status`, `dose_mg`, `route`, `frequency_hours`, `duration_days`, `prescribed_by_id`, `validated_by_id`, `interactions_checked`, `manual_review_confirmed` (`RF-028`, `RF-029`). |
| `MedicationBatch` (`medication_batches`) | Inventario por lote y fecha de caducidad (`PN-04`, `RF-012`, `RF-013`). | `lot_number`, `quantity_initial`, `quantity_available` (`>= 0`), `expiration_date`. |
| `ScheduledDose` (`scheduled_doses`) | Cada toma individual generada al validar una prescripción (`RF-011`). | `status`, `dose_mg`, `scheduled_at`, `batch_id`, `dispensed_at`, `omitted_at`, `omission_reason`, `version` (soporte para concurrencia). |
| `DoseAdministration` (`dose_administrations`) | Registro clínico inmutable de la administración ejecutada en `PN-05` (`RF-014`). | `scheduled_dose_id` único (`RN-004`), `scanned_qr_code` (`RN-005`), `audit_log_id` obligatorio (`RN-006`), `administered_at`. |
| `AuditLog` (`audit_logs`) | Bitácora *append-only* de accesos, operaciones críticas, cambios de estado e intentos bloqueados (`RF-021`, `RF-022`, `RN-006`). | `user_id`, `patient_id` (opcional si no aplica), `action`, `entity_type`, `entity_id`, `result`, `reason`, `metadata` (JSONB), `occurred_at`. Sin operaciones `UPDATE` ni `DELETE`. |
| `Alert` (`alerts`) | Registro de alertas próximas y atrasadas (`PN-06`, `RF-026`, `RF-027`). | `scheduled_dose_id`, `type`, `notify_pharmacy` (cuando está atrasada y sigue `PROGRAMADA`), `is_resolved`. |

---

## 4. Restricciones de integridad en BD mapeadas a reglas críticas

| Regla / Requisito | Restricción física en PostgreSQL | Control complementario en transacción de servidor | Qué previene |
|---|---|---|---|
| **`RN-004`** (No doble administración) | `UNIQUE (scheduled_dose_id)` en `dose_administrations` + columna `version` en `scheduled_doses`. | `SELECT ... FROM scheduled_doses WHERE id = $1 FOR UPDATE` dentro de `prisma.$transaction`, verificando `status = 'DISPENSADA'` antes de insertar y actualizar a `ADMINISTRADA`. | Administración duplicada, incluso bajo solicitudes simultáneas o reintentos tras caída (`CA-04`, `RNF-003`, `RNF-013`). |
| **`RN-001`** (Solo prescripción Validada y dosis Dispensada) | Claves foráneas `scheduled_doses.prescription_id -> prescriptions.id` y `scheduled_doses.batch_id -> medication_batches.id` + `CHECK (status <> 'DISPENSADA' OR batch_id IS NOT NULL)` en `scheduled_doses`. | Verificación transaccional bloqueando la dosis y comprobando `prescription.status = 'VALIDADA'` y `dose.status = 'DISPENSADA'`. Si falla, se rechaza y se audita el intento (`CA-01`). | Administración de prescripciones en Borrador, Prescrita, Rechazada, Suspendida, Cancelada o Completada, o de dosis no dispensadas. |
| **`RN-002`** (Bloqueo por alergia) | Índice compuesto `idx_allergies_patient_ingredient (patient_id, active_ingredient)` + `UNIQUE (patient_id, active_ingredient)` en `allergies`. | Consulta en servidor dentro de `PN-03` (`RF-010`) y re-verificación obligatoria dentro de la transacción de `PN-05` (`CA-02`) comparando principio activo normalizado. | Validación o administración a un paciente con alergia registrada (incluso si la alergia se registró después de validar). |
| **`RN-003`** (Límite de dosis máxima diaria) | `CHECK (dose_mg > 0)` en `prescriptions`, `scheduled_doses` y `dose_administrations`; `CHECK (max_daily_dose_mg > 0)` en `medications`; índice `idx_dose_admin_patient_time (patient_id, administered_at)` en `dose_administrations`. | Consulta agregada `SUM(da.dose_mg)` de las últimas 24 horas por `(patient_id, medication.active_ingredient)` sumada a la dosis actual; se bloquea si `acumulado + dosis_actual > max_daily_dose_mg` (igualarlo está permitido, `CA-03`). | Sobredosis acumulada en 24 h considerando todas las prescripciones activas del mismo principio activo. |
| **`RN-005`** (Verificación de paciente por QR) | `UNIQUE (qr_code)` y `NOT NULL` en `patients.qr_code`; `scanned_qr_code NOT NULL` en `dose_administrations`. | Comparación exacta en servidor `scanned_qr_code === patient.qr_code` antes de permitir la inserción en `dose_administrations`; si difiere o falta, se bloquea y audita (`CA-05`). | Administración al paciente equivocado o confirmación sin lectura de pulsera. |
| **`RN-006`** (Auditoría obligatoria e inmutable) | `audit_log_id UUID NOT NULL REFERENCES audit_logs(id)` en `dose_administrations`; permisos de rol de BD / capa de repositorio en `audit_logs` restringidos a `INSERT` y `SELECT` (sin `UPDATE`/`DELETE`). | En `PN-05`, el registro en `audit_logs` se inserta dentro de la misma `prisma.$transaction` que `dose_administrations` y la actualización de `scheduled_doses`. Si la inserción de auditoría falla, toda la transacción hace `ROLLBACK` (`CA-06`, `RF-020`). | Administraciones sin rastro de auditoría o alteración posterior de la bitácora (`RF-021`, `RF-022`). |
| **`RF-012` / `RF-013`** (Integridad de stock y lotes) | `CHECK (quantity_initial > 0)`, `CHECK (quantity_available >= 0)` y `CHECK (quantity_available <= quantity_initial)` en `medication_batches`; `UNIQUE (medication_id, lot_number)`. | En `PN-04`, bloqueo `SELECT ... FOR UPDATE` sobre `medication_batches`, verificación `expiration_date >= CURRENT_DATE` y `quantity_available >= 1`, decremento atómico y cambio de dosis a `DISPENSADA` en la misma transacción (`RNF-003`). | Stock negativo, dispensación de lotes caducados o inconsistencia entre dosis dispensada y stock descontado. |
| **`PN-03` separación de funciones** | `CHECK (validated_by_id IS NULL OR validated_by_id <> prescribed_by_id)` en `prescriptions`. | Validación adicional en servicio `pharmacy` verificando que el usuario autenticado tenga rol `FARMACEUTICO` y `user.id !== prescription.prescribedById`. | Auto-validación de prescripciones por el mismo usuario. |

---

## 5. Índices recomendados para rendimiento (`RNF-006`, `RF-023`..`RF-027`)

| Tabla | Índice | Propósito |
|---|---|---|
| `patients` | `idx_patients_full_name` (`full_name`) | Búsqueda de pacientes por nombre (`RF-023`). |
| `allergies` | `uq_allergies_patient_ingredient` (`patient_id`, `active_ingredient`) | Verificación rápida `RN-002` en `PN-03` y `PN-05`. |
| `scheduled_doses` | `idx_doses_status_scheduled` (`status`, `scheduled_at`) | Consulta de dosis pendientes (`RF-024`) y cálculo de alertas próximas/atrasadas (`RF-026`, `RF-027`). |
| `scheduled_doses` | `idx_doses_patient_status_scheduled` (`patient_id`, `status`, `scheduled_at`) | Filtro por paciente y hora en `PN-05`. |
| `dose_administrations` | `idx_dose_admin_patient_time` (`patient_id`, `administered_at`) | Cálculo de dosis acumulada en últimas 24 h (`RN-003`) y tablero (`RF-025`). |
| `medication_batches` | `idx_batches_med_exp` (`medication_id`, `expiration_date`) | Selección FEFO (primero el que caduca antes, `PN-04`). |
| `audit_logs` | `idx_audit_occurred_at` (`occurred_at`), `idx_audit_user_time` (`user_id`, `occurred_at`), `idx_audit_patient_time` (`patient_id`, `occurred_at`) | Consultas filtradas del Auditor (`RF-022`). |
