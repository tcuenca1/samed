import { UnprocessableEntityException } from '@nestjs/common';
import { DoseStatus, Prisma, PrescriptionStatus } from '@prisma/client';
import { CleanroomAdministerService } from '../../src/administrations/cleanroom/cleanroom-administer.service';
import { CleanroomDoseContext } from '../../src/administrations/cleanroom/cleanroom-administer.repository';

function makeDose(overrides?: Partial<CleanroomDoseContext>): CleanroomDoseContext {
  return {
    id: 'dose-2',
    prescriptionId: 'rx-2',
    patientId: 'pat-2',
    batchId: 'batch-2',
    status: DoseStatus.DISPENSADA,
    doseMg: new Prisma.Decimal(1000),
    prescription: {
      id: 'rx-2',
      status: PrescriptionStatus.VALIDADA,
      medication: {
        id: 'med-par',
        activeIngredient: 'Paracetamol',
        maxDailyDoseMg: new Prisma.Decimal(4000),
      },
    },
    patient: { id: 'pat-2', qrCode: 'SAMED-PAT-0002' },
    ...overrides,
  };
}

describe('Cleanroom INC-CR-2 (TC-113, TC-114, TC-115)', () => {
  it('TC-113: bloquea INV-002 (CA-02) por alergia sobrevenida con distinta capitalizacion y tildes', async () => {
    const dose = makeDose({
      prescription: {
        id: 'rx-amo',
        status: PrescriptionStatus.VALIDADA,
        medication: {
          id: 'med-amo',
          activeIngredient: 'Amoxicilína',
          maxDailyDoseMg: new Prisma.Decimal(3000),
        },
      },
    });

    const repo = {
      findDoseContext: jest.fn(async () => dose),
      persistValidatedAdministration: jest.fn(async ({ validateClinicalInTx }) => {
        validateClinicalInTx({}, ['  AMOXICILINA '], new Prisma.Decimal(0));
        return {};
      }),
      auditBlockedAttempt: jest.fn(async () => undefined),
    };

    const service = new CleanroomAdministerService(repo as never);
    await expect(
      service.administerDose('dose-2', { scannedQrCode: 'SAMED-PAT-0002' }, 'enf-1'),
    ).rejects.toThrow(UnprocessableEntityException);
    expect(repo.auditBlockedAttempt).toHaveBeenCalledTimes(1);
  });

  it('TC-114: permite frontera exacta INV-003 (S_24h + actual === max_daily_dose_mg, CA-03)', async () => {
    const repo = {
      findDoseContext: jest.fn(async () => makeDose()),
      persistValidatedAdministration: jest.fn(async ({ validateClinicalInTx }) => {
        // 3000 + 1000 === 4000 (igualdad exacta permitida)
        validateClinicalInTx({}, [], new Prisma.Decimal(3000));
        return {
          id: 'adm-2',
          scheduledDoseId: 'dose-2',
          patientId: 'pat-2',
          administeredById: 'enf-1',
          auditLogId: 'aud-2',
          scannedQrCode: 'SAMED-PAT-0002',
          doseMg: new Prisma.Decimal(1000),
          administeredAt: new Date('2026-12-15T14:00:00Z'),
          notes: null,
        };
      }),
      auditBlockedAttempt: jest.fn(async () => undefined),
    };

    const service = new CleanroomAdministerService(repo as never);
    const res = await service.administerDose(
      'dose-2',
      { scannedQrCode: 'SAMED-PAT-0002' },
      'enf-1',
    );
    expect(res.id).toBe('adm-2');
    expect(repo.auditBlockedAttempt).not.toHaveBeenCalled();
  });

  it('TC-115: bloquea INV-003 (CA-03) cuando S_24h + actual > max_daily_dose_mg (multi-prescripcion)', async () => {
    const repo = {
      findDoseContext: jest.fn(async () => makeDose()),
      persistValidatedAdministration: jest.fn(async ({ validateClinicalInTx }) => {
        // 3500 (acumulado de 2 prescripciones) + 1000 = 4500 > 4000
        validateClinicalInTx({}, [], new Prisma.Decimal(3500));
        return {};
      }),
      auditBlockedAttempt: jest.fn(async () => undefined),
    };

    const service = new CleanroomAdministerService(repo as never);
    await expect(
      service.administerDose('dose-2', { scannedQrCode: 'SAMED-PAT-0002' }, 'enf-1'),
    ).rejects.toThrow(UnprocessableEntityException);
    expect(repo.auditBlockedAttempt).toHaveBeenCalledTimes(1);
  });
});
