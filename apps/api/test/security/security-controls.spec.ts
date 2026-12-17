import { ForbiddenException } from '@nestjs/common';
import { PrescriptionStatus, Role } from '@prisma/client';
import {
  AdministerDoseRequestSchema,
  CreatePrescriptionRequestSchema,
  CreateUserRequestSchema,
  esRolClinico,
  tienePermiso,
} from '@samed/shared';
import { AllExceptionsFilter } from '../../src/common/filters/all-exceptions.filter';
import { AuditRepository } from '../../src/audit/audit.repository';
import { PatientsService } from '../../src/patients/patients.service';
import { PrescriptionsService } from '../../src/prescriptions/prescriptions.service';

describe('Controles de seguridad transversales (TC-209..214 / CTL-001..015)', () => {
  it('TC-209 (CTL-008): rechaza mass-assignment de campos no declarados en DTOs criticos', () => {
    expect(
      CreateUserRequestSchema.safeParse({
        username: 'nuevo.usr',
        password: 'Password123!',
        fullName: 'Usuario Prueba',
        role: Role.ENFERMERIA,
        isActive: false,
      }).success,
    ).toBe(false);

    expect(
      CreatePrescriptionRequestSchema.safeParse({
        patientId: '00000000-0000-4000-8000-000000000001',
        medicationId: '00000000-0000-4000-8000-000000000002',
        doseMg: 500,
        route: 'ORAL',
        frequencyHours: 8,
        durationDays: 3,
        status: 'VALIDADA',
      }).success,
    ).toBe(false);

    expect(
      AdministerDoseRequestSchema.safeParse({
        scannedQrCode: 'SAMED-PAT-0001',
        administeredById: 'otro-id',
      }).success,
    ).toBe(false);
  });

  it('TC-210 (RF-019 / CTL-014): AllExceptionsFilter sanitiza errores internos sin filtrar SQL ni stack traces', () => {
    const filter = new AllExceptionsFilter();
    let capturedStatus = 0;
    let capturedBody: Record<string, unknown> = {};

    const host = {
      switchToHttp: () => ({
        getRequest: () => ({ originalUrl: '/doses/1/administer', method: 'POST' }),
        getResponse: () => ({
          status(code: number) {
            capturedStatus = code;
            return this;
          },
          json(payload: Record<string, unknown>) {
            capturedBody = payload;
            return this;
          },
        }),
      }),
    };

    filter.catch(new Error('SELECT password_hash FROM users WHERE id = 1; stack at Prisma'), host as never);
    expect(capturedStatus).toBe(500);
    expect(capturedBody.errorId).toMatch(/^[0-9a-f-]{36}$/i);
    expect(JSON.stringify(capturedBody)).not.toContain('SELECT');
    expect(JSON.stringify(capturedBody)).not.toContain('password_hash');
  });

  it('TC-211 (CTL-011): AuditRepository es estrictamente append-only (sin update ni delete)', () => {
    const protoMethods = Object.getOwnPropertyNames(AuditRepository.prototype);
    expect(protoMethods).toContain('createInTransaction');
    expect(protoMethods).toContain('createIndependent');
    expect(protoMethods.some((m) => /update|delete|remove|truncate/i.test(m))).toBe(false);
  });

  it('TC-212 (RF-032): impide auto-validacion de prescripcion por el mismo usuario con 403 auditado', async () => {
    const prisma = {
      prescription: {
        findUnique: jest.fn(async () => ({
          id: 'rx-self',
          patientId: 'pat-1',
          prescribedById: 'user-same',
          status: PrescriptionStatus.PRESCRITA,
          medication: { activeIngredient: 'paracetamol' },
          patient: { allergies: [] },
        })),
      },
    };
    const auditRepo = { createIndependent: jest.fn(async () => ({})) };
    const svc = new PrescriptionsService(prisma as never, auditRepo as never, {} as never);

    await expect(svc.validate('rx-self', { manualInteractionReviewConfirmed: false }, 'user-same')).rejects.toThrow(
      ForbiddenException,
    );
    expect(auditRepo.createIndependent).toHaveBeenCalledWith(
      expect.objectContaining({ result: 'BLOQUEADO' }),
    );
  });

  it('TC-213 (RNF-108): ADMINISTRADOR solo recibe ficha administrativa del paciente (sin alergias)', async () => {
    const prisma = {
      patient: {
        findUnique: jest.fn(async () => ({
          id: 'pat-1',
          documentNumber: 'SYN-0001',
          qrCode: 'SAMED-PAT-0001',
          fullName: 'Paciente Sintetico',
          birthDate: new Date('1990-01-01'),
          ward: 'MI',
          bed: '1',
          noKnownAllergies: false,
          allergies: [{ id: 'al-1', activeIngredient: 'amoxicilina' }],
        })),
      },
    };
    const svc = new PatientsService(prisma as never, {} as never);
    const adminView = (await svc.findById('pat-1', Role.ADMINISTRADOR)) as Record<string, unknown>;
    expect(adminView.allergies).toBeUndefined();
    expect(adminView.noKnownAllergies).toBeUndefined();

    const medicoView = (await svc.findById('pat-1', Role.MEDICO)) as Record<string, unknown>;
    expect(Array.isArray(medicoView.allergies)).toBe(true);
  });

  it('TC-214 (RNF-101 / RNF-108): matriz @samed/shared separa roles clinicos y administrativos', () => {
    expect(esRolClinico('ADMINISTRADOR')).toBe(false);
    expect(esRolClinico('AUDITOR')).toBe(false);
    expect(esRolClinico('ENFERMERIA')).toBe(true);
    expect(tienePermiso('ADMINISTRADOR', 'doses:administer')).toBe(false);
    expect(tienePermiso('ENFERMERIA', 'doses:administer')).toBe(true);
  });
});
