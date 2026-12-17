-- RFC-001: Incorporacion de autenticacion multifactor (MFA) compatible con sesiones existentes
ALTER TABLE "users"
  ADD COLUMN "mfa_enabled" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "mfa_secret" VARCHAR(128),
  ADD COLUMN "mfa_backup_codes_hash" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "mfa_failed_attempts" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "mfa_locked_until" TIMESTAMP(3);

ALTER TABLE "refresh_tokens"
  ADD COLUMN "mfa_verified_at" TIMESTAMP(3);
