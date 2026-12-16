import { ConflictException, UnprocessableEntityException } from '@nestjs/common';
import { DoseStatus, Prisma, PrescriptionStatus } from '@prisma/client';
import { CleanroomAdministerService } from '../../src/administrations/cleanroom/cleanroom-administer.service';
import { CleanroomDoseContext } from '../../src/administrations/cleanroom/cleanroom-administer.repository';

function makeDose(overrides?: Partial<CleanroomDoseContext>): CleanroomDoseContext {
  return {
    id: 'dose-1',
    prescriptionId: 'rx-1',
    patientId: 'pat-1',
    batchId: 'batch-1',
    status: DoseStatus.DISPENSADA,
    doseMg: new Prisma.Decimal(500),
    prescription: {
      id: 'rx-1',
      status: PrescriptionStatus.VALIDADA,
      medication: {
        id: 'med-1',
        activeIngredient: 'paracetamol',
        maxDailyDoseMg: new Prisma.Decimal(4000),
      },
    },
    patient: { id: 'pat-1', qrCode: 'SAMED-PAT-0001' },
    ...overrides,
  };
}

function makeRepo(dose: CleanroomDoseContext) {
  return {
    executeAtomicAdministration: jest.fn(async ({ hooks, scannedQrCode, actorId }) => {
      hooks.validateAllRules({ dose, allergies: [], accumulated24h: new Prisma.Decimal(0) });
      return {
        administration: {
          id: 'adm-1',
          scheduledDoseId: dose.id,
          patientId: dose.patientId,
          administeredById: actorId,
          auditLogId: 'aud-1',
          scannedQrCode,
          doseMg: dose.doseMg,
          administeredAt: new Date('2026-12-15T12:00:00Z'),
          notes: null,
        },
        prescriptionCompleted: false,
      };
    }),
    auditBlockedAttempt: jest.fn(async () => undefined),
  };
}

describe('Cleanroom INC-CR-1 (TC-110, TC-111, TC-112)', () => {
  it('TC-110: flujo feliz base (CA-00) persiste administracion y AuditLog', async () => {
    const repo = makeRepo(makeDose());
    const service = new CleanroomAdministerService(repo as never);
    const result = await service.administerDose(
      'dose-1',
      { scannedQrCode: 'SAMED-PAT-0001' },
      'enf-1',
    );

    expect(result.id).toBe('adm-1');
    expect(result.auditLogId).toBe('aud-1');
    expect(repo.auditBlockedAttempt).not.toHaveBeenCalled();
  });

  it('TC-111: rechaza INV-001 (CA-01) en los 6 estados invalidos de prescripcion y dosis no DISPENSADA', async () => {
    const invalidRxStates: PrescriptionStatus[] = [
      PrescriptionStatus.BORRADOR,
      PrescriptionStatus.PRESCRITA,
      PrescriptionStatus.RECHAZADA,
      PrescriptionStatus.SUSPENDIDA,
      PrescriptionStatus.CANCELADA,
      PrescriptionStatus.COMPLETADA,
    ];

    for (const status of invalidRxStates) {
      const repo = makeRepo(
        makeDose({
          prescription: {
            id: 'rx-1',
            status,
            medication: {
              id: 'med-1',
              activeIngredient: 'paracetamol',
              maxDailyDoseMg: new Prisma.Decimal(4000),
            },
          },
        }),
      );
      const service = new CleanroomAdministerService(repo as never);
      await expect(
        service.administerDose('dose-1', { scannedQrCode: 'SAMED-PAT-0001' }, 'enf-1'),
      ).rejects.toThrow(ConflictException);
      expect(repo.auditBlockedAttempt).toHaveBeenCalledTimes(1);
    }

    const invalidDoseStates: DoseStatus[] = [
      DoseStatus.PROGRAMADA,
      DoseStatus.OMITIDA,
      DoseStatus.CANCELADA,
    ];

    for (const dStatus of invalidDoseStates) {
      const repo = makeRepo(makeDose({ status: dStatus, batchId: null }));
      const service = new CleanroomAdministerService(repo as never);
      await expect(
        service.administerDose('dose-1', { scannedQrCode: 'SAMED-PAT-0001' }, 'enf-1'),
      ).rejects.toThrow(ConflictException);
      expect(repo.auditBlockedAttempt).toHaveBeenCalledTimes(1);
    }
  });

  it('TC-112: rechaza INV-005 (CA-05) ante QR distinto sin filtrar el QR esperado', async () => {
    const repo = makeRepo(makeDose());
    const service = new CleanroomAdministerService(repo as never);

    try {
      await service.administerDose('dose-1', { scannedQrCode: 'SAMED-PAT-9999' }, 'enf-1');
      fail('Debio rechazar QR distinto');
    } catch (err: unknown) {
      expect(err).toBeInstanceOf(UnprocessableEntityException);
      expect((err as UnprocessableEntityException).message).not.toContain('SAMED-PAT-0001');
    }
    expect(repo.auditBlockedAttempt).toHaveBeenCalledTimes(1);
  });
});
