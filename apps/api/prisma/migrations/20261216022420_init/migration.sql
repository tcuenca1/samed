-- CreateEnum
CREATE TYPE "Role" AS ENUM ('MEDICO', 'FARMACEUTICO', 'ENFERMERIA', 'ADMINISTRADOR', 'AUDITOR');

-- CreateEnum
CREATE TYPE "PrescriptionStatus" AS ENUM ('BORRADOR', 'PRESCRITA', 'VALIDADA', 'RECHAZADA', 'CANCELADA', 'SUSPENDIDA', 'COMPLETADA');

-- CreateEnum
CREATE TYPE "DoseStatus" AS ENUM ('PROGRAMADA', 'DISPENSADA', 'ADMINISTRADA', 'OMITIDA', 'CANCELADA');

-- CreateEnum
CREATE TYPE "AlertType" AS ENUM ('PROXIMA', 'ATRASADA', 'ATRASADA_SIN_DISPENSAR');

-- CreateEnum
CREATE TYPE "AuditResult" AS ENUM ('EXITO', 'BLOQUEADO', 'ERROR');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "username" VARCHAR(60) NOT NULL,
    "password_hash" TEXT NOT NULL,
    "full_name" VARCHAR(120) NOT NULL,
    "role" "Role" NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "failed_login_attempts" INTEGER NOT NULL DEFAULT 0,
    "locked_until" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "refresh_tokens" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "revoked_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "refresh_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "patients" (
    "id" UUID NOT NULL,
    "document_number" VARCHAR(40) NOT NULL,
    "qr_code" VARCHAR(120) NOT NULL,
    "full_name" VARCHAR(120) NOT NULL,
    "birth_date" DATE NOT NULL,
    "ward" VARCHAR(60),
    "bed" VARCHAR(30),
    "no_known_allergies" BOOLEAN NOT NULL DEFAULT true,
    "admitted_by_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "patients_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "allergies" (
    "id" UUID NOT NULL,
    "patient_id" UUID NOT NULL,
    "active_ingredient" VARCHAR(120) NOT NULL,
    "severity" VARCHAR(20),
    "notes" VARCHAR(500),
    "recorded_by_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "allergies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "medications" (
    "id" UUID NOT NULL,
    "code" VARCHAR(40) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "active_ingredient" VARCHAR(120) NOT NULL,
    "max_daily_dose_mg" DECIMAL(10,2) NOT NULL,
    "unit" VARCHAR(20) NOT NULL DEFAULT 'mg',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "medications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "prescriptions" (
    "id" UUID NOT NULL,
    "patient_id" UUID NOT NULL,
    "medication_id" UUID NOT NULL,
    "prescribed_by_id" UUID NOT NULL,
    "validated_by_id" UUID,
    "status" "PrescriptionStatus" NOT NULL DEFAULT 'BORRADOR',
    "dose_mg" DECIMAL(10,2) NOT NULL,
    "route" VARCHAR(40) NOT NULL,
    "frequency_hours" INTEGER NOT NULL,
    "duration_days" INTEGER NOT NULL,
    "rejection_reason" VARCHAR(500),
    "suspension_reason" VARCHAR(500),
    "interactions_checked" BOOLEAN NOT NULL DEFAULT false,
    "manual_review_confirmed" BOOLEAN NOT NULL DEFAULT false,
    "manual_review_notes" VARCHAR(500),
    "emitted_at" TIMESTAMP(3),
    "validated_at" TIMESTAMP(3),
    "suspended_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "prescriptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "medication_batches" (
    "id" UUID NOT NULL,
    "medication_id" UUID NOT NULL,
    "lot_number" VARCHAR(60) NOT NULL,
    "quantity_initial" INTEGER NOT NULL,
    "quantity_available" INTEGER NOT NULL,
    "expiration_date" DATE NOT NULL,
    "registered_by_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "medication_batches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "scheduled_doses" (
    "id" UUID NOT NULL,
    "prescription_id" UUID NOT NULL,
    "patient_id" UUID NOT NULL,
    "batch_id" UUID,
    "dispensed_by_id" UUID,
    "omitted_by_id" UUID,
    "status" "DoseStatus" NOT NULL DEFAULT 'PROGRAMADA',
    "dose_mg" DECIMAL(10,2) NOT NULL,
    "scheduled_at" TIMESTAMP(3) NOT NULL,
    "dispensed_at" TIMESTAMP(3),
    "omitted_at" TIMESTAMP(3),
    "omission_reason" VARCHAR(500),
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "scheduled_doses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dose_administrations" (
    "id" UUID NOT NULL,
    "scheduled_dose_id" UUID NOT NULL,
    "patient_id" UUID NOT NULL,
    "administered_by_id" UUID NOT NULL,
    "audit_log_id" UUID NOT NULL,
    "scanned_qr_code" VARCHAR(120) NOT NULL,
    "dose_mg" DECIMAL(10,2) NOT NULL,
    "administered_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "notes" VARCHAR(500),

    CONSTRAINT "dose_administrations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" UUID NOT NULL,
    "user_id" UUID,
    "patient_id" UUID,
    "action" VARCHAR(80) NOT NULL,
    "entity_type" VARCHAR(60) NOT NULL,
    "entity_id" VARCHAR(80) NOT NULL,
    "result" "AuditResult" NOT NULL,
    "reason" VARCHAR(500),
    "metadata" JSONB,
    "occurred_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "alerts" (
    "id" UUID NOT NULL,
    "scheduled_dose_id" UUID NOT NULL,
    "patient_id" UUID NOT NULL,
    "type" "AlertType" NOT NULL,
    "notify_pharmacy" BOOLEAN NOT NULL DEFAULT false,
    "is_resolved" BOOLEAN NOT NULL DEFAULT false,
    "triggered_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolved_at" TIMESTAMP(3),

    CONSTRAINT "alerts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");

-- CreateIndex
CREATE UNIQUE INDEX "refresh_tokens_token_hash_key" ON "refresh_tokens"("token_hash");

-- CreateIndex
CREATE INDEX "idx_refresh_tokens_user" ON "refresh_tokens"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "patients_document_number_key" ON "patients"("document_number");

-- CreateIndex
CREATE UNIQUE INDEX "patients_qr_code_key" ON "patients"("qr_code");

-- CreateIndex
CREATE INDEX "idx_patients_full_name" ON "patients"("full_name");

-- CreateIndex
CREATE UNIQUE INDEX "uq_allergies_patient_ingredient" ON "allergies"("patient_id", "active_ingredient");

-- CreateIndex
CREATE UNIQUE INDEX "medications_code_key" ON "medications"("code");

-- CreateIndex
CREATE INDEX "idx_prescriptions_patient_status" ON "prescriptions"("patient_id", "status");

-- CreateIndex
CREATE INDEX "idx_batches_med_exp" ON "medication_batches"("medication_id", "expiration_date");

-- CreateIndex
CREATE UNIQUE INDEX "uq_batches_med_lot" ON "medication_batches"("medication_id", "lot_number");

-- CreateIndex
CREATE INDEX "idx_doses_status_scheduled" ON "scheduled_doses"("status", "scheduled_at");

-- CreateIndex
CREATE INDEX "idx_doses_patient_status_scheduled" ON "scheduled_doses"("patient_id", "status", "scheduled_at");

-- CreateIndex
CREATE UNIQUE INDEX "dose_administrations_scheduled_dose_id_key" ON "dose_administrations"("scheduled_dose_id");

-- CreateIndex
CREATE UNIQUE INDEX "dose_administrations_audit_log_id_key" ON "dose_administrations"("audit_log_id");

-- CreateIndex
CREATE INDEX "idx_dose_admin_patient_time" ON "dose_administrations"("patient_id", "administered_at");

-- CreateIndex
CREATE INDEX "idx_audit_occurred_at" ON "audit_logs"("occurred_at");

-- CreateIndex
CREATE INDEX "idx_audit_user_time" ON "audit_logs"("user_id", "occurred_at");

-- CreateIndex
CREATE INDEX "idx_audit_patient_time" ON "audit_logs"("patient_id", "occurred_at");

-- CreateIndex
CREATE INDEX "idx_alerts_resolved_time" ON "alerts"("is_resolved", "triggered_at");

-- AddForeignKey
ALTER TABLE "refresh_tokens" ADD CONSTRAINT "refresh_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "patients" ADD CONSTRAINT "patients_admitted_by_id_fkey" FOREIGN KEY ("admitted_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "allergies" ADD CONSTRAINT "allergies_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "allergies" ADD CONSTRAINT "allergies_recorded_by_id_fkey" FOREIGN KEY ("recorded_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prescriptions" ADD CONSTRAINT "prescriptions_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prescriptions" ADD CONSTRAINT "prescriptions_medication_id_fkey" FOREIGN KEY ("medication_id") REFERENCES "medications"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prescriptions" ADD CONSTRAINT "prescriptions_prescribed_by_id_fkey" FOREIGN KEY ("prescribed_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prescriptions" ADD CONSTRAINT "prescriptions_validated_by_id_fkey" FOREIGN KEY ("validated_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "medication_batches" ADD CONSTRAINT "medication_batches_medication_id_fkey" FOREIGN KEY ("medication_id") REFERENCES "medications"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "medication_batches" ADD CONSTRAINT "medication_batches_registered_by_id_fkey" FOREIGN KEY ("registered_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "scheduled_doses" ADD CONSTRAINT "scheduled_doses_prescription_id_fkey" FOREIGN KEY ("prescription_id") REFERENCES "prescriptions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "scheduled_doses" ADD CONSTRAINT "scheduled_doses_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "scheduled_doses" ADD CONSTRAINT "scheduled_doses_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "medication_batches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "scheduled_doses" ADD CONSTRAINT "scheduled_doses_dispensed_by_id_fkey" FOREIGN KEY ("dispensed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "scheduled_doses" ADD CONSTRAINT "scheduled_doses_omitted_by_id_fkey" FOREIGN KEY ("omitted_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dose_administrations" ADD CONSTRAINT "dose_administrations_scheduled_dose_id_fkey" FOREIGN KEY ("scheduled_dose_id") REFERENCES "scheduled_doses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dose_administrations" ADD CONSTRAINT "dose_administrations_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dose_administrations" ADD CONSTRAINT "dose_administrations_administered_by_id_fkey" FOREIGN KEY ("administered_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dose_administrations" ADD CONSTRAINT "dose_administrations_audit_log_id_fkey" FOREIGN KEY ("audit_log_id") REFERENCES "audit_logs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alerts" ADD CONSTRAINT "alerts_scheduled_dose_id_fkey" FOREIGN KEY ("scheduled_dose_id") REFERENCES "scheduled_doses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alerts" ADD CONSTRAINT "alerts_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Restricciones fisicas CHECK (Modelo_Datos_v1.md §4)
ALTER TABLE "medications"
  ADD CONSTRAINT "chk_medications_max_daily_dose_positive" CHECK ("max_daily_dose_mg" > 0);

ALTER TABLE "prescriptions"
  ADD CONSTRAINT "chk_prescriptions_dose_positive" CHECK ("dose_mg" > 0),
  ADD CONSTRAINT "chk_prescriptions_no_self_validation" CHECK ("validated_by_id" IS NULL OR "validated_by_id" <> "prescribed_by_id");

ALTER TABLE "medication_batches"
  ADD CONSTRAINT "chk_batches_quantity_initial_positive" CHECK ("quantity_initial" > 0),
  ADD CONSTRAINT "chk_batches_quantity_available_bounds" CHECK ("quantity_available" >= 0 AND "quantity_available" <= "quantity_initial");

ALTER TABLE "scheduled_doses"
  ADD CONSTRAINT "chk_scheduled_doses_dose_positive" CHECK ("dose_mg" > 0),
  ADD CONSTRAINT "chk_scheduled_doses_dispensed_requires_batch" CHECK ("status" <> 'DISPENSADA' OR "batch_id" IS NOT NULL);

ALTER TABLE "dose_administrations"
  ADD CONSTRAINT "chk_dose_administrations_dose_positive" CHECK ("dose_mg" > 0);
