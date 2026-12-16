import { ConflictException, UnprocessableEntityException } from '@nestjs/common';
import { DoseStatus, Prisma, PrescriptionStatus } from '@prisma/client';
import { CleanroomAdministerRepository } from '../../src/administrations/cleanroom/cleanroom-administer.repository';
import { CleanroomAdministerService } from '../../src/administrations/cleanroom/cleanroom-administer.service';

function makeEmergencyMocks(options?: {
  rxStatus?: PrescriptionStatus;
  doseStatus?: DoseStatus;
  allergies?: string[];
  accumulated24h?: number;
}) {
  const createdAlerts: unknown[] = [];
  const tx = {
    $queryRaw: jest.fn(async () => [{ id: 'dose-em-1' }]),
    $executeRaw: jest.fn(async () => 1),
    scheduledDose: {
      findUnique: jest.fn(async () => ({
        id: 'dose-em-1',
        prescriptionId: 'rx-em-1',
        patientId: 'pat-em-1',
        batchId: null,
        status: options?.doseStatus ?? DoseStatus.PROGRAMADA,
        doseMg: new Prisma.Decimal(500),
        prescription: {
          id: 'rx-em-1',
          status: options?.rxStatus ?? PrescriptionStatus.PRESCRITA,
          medication: {
            id: 'med-em-1',
            activeIngredient: 'paracetamol',
            maxDailyDoseMg: new Prisma.Decimal(1000),
          },
        },
        patient: { id: 'pat-em-1', qrCode: 'SAMED-PAT-EM01' },
      })),
      update: jest.fn(async () => ({ id: 'dose-em-1', status: DoseStatus.ADMINISTRADA })),
      count: jest.fn(async () => 0),
    },
    allergy: {
      findMany: jest.fn(async () => (options?.allergies ?? []).map((a) => ({ activeIngredient: a }))),
    },
    doseAdministration: {
      findMany: jest.fn(async () =>
        options?.accumulated24h
          ? [
              {
                doseMg: new Prisma.Decimal(options.accumulated24h),
                scheduledDose: { prescription: { medication: { activeIngredient: 'paracetamol' } } },
              },
            ]
          : [],
      ),
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => ({
        id: 'adm-em-1',
        ...data,
      })),
    },
    alert: {
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
        createdAlerts.push(data);
        return { id: 'alert-em-1', ...data };
      }),
    },
    prescription: {
      updateMany: jest.fn(async () => ({ count: 0 })),
    },
  };

  const prisma = {
    $transaction: jest.fn(async (cb: (c: typeof tx) => Promise<unknown>) => cb(tx)),
  };
  const auditRepo = {
    createInTransaction: jest.fn(async (_tx: unknown, payload: Record<string, unknown>) => ({
      id: 'aud-em-1',
      ...payload,
    })),
    createIndependent: jest.fn(async () => ({ id: 'aud-blk' })),
  };

  return { tx, prisma, auditRepo, createdAlerts };
}

describe('Cleanroom INC-001 / RF-034 Emergencia acotada (TC-119, TC-120)', () => {
  it('TC-119: emergencia valida (PRESCRITA + motivo >= 10) persiste AuditLog de emergencia y alerta a Farmacia (INV-007); rechaza sin motivo o en BORRADOR/SUSPENDIDA', async () => {
    const okMock = makeEmergencyMocks();
    const repo = new CleanroomAdministerRepository(okMock.prisma as never, okMock.auditRepo as never);
    const svc = new CleanroomAdministerService(repo);

    const res = await svc.administerDose(
      'dose-em-1',
      {
        scannedQrCode: 'SAMED-PAT-EM01',
        emergencyOverride: true,
        emergencyReason: 'Codigo rojo paro cardiorrespiratorio',
      },
      'enf-1',
    );

    expect(res.id).toBe('adm-em-1');
    expect(okMock.auditRepo.createInTransaction).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ action: 'DOSE_ADMINISTER_EMERGENCY' }),
    );
    expect(okMock.createdAlerts).toHaveLength(1);
    expect(okMock.createdAlerts[0]).toEqual(expect.objectContaining({ notifyPharmacy: true }));

    const noReasonMock = makeEmergencyMocks();
    const svcNoReason = new CleanroomAdministerService(
      new CleanroomAdministerRepository(noReasonMock.prisma as never, noReasonMock.auditRepo as never),
    );
    await expect(
      svcNoReason.administerDose(
        'dose-em-1',
        { scannedQrCode: 'SAMED-PAT-EM01', emergencyOverride: true, emergencyReason: 'corto' },
        'enf-1',
      ),
    ).rejects.toThrow(UnprocessableEntityException);

    for (const blockedStatus of [PrescriptionStatus.BORRADOR, PrescriptionStatus.SUSPENDIDA]) {
      const blkMock = makeEmergencyMocks({ rxStatus: blockedStatus });
      const svcBlk = new CleanroomAdministerService(
        new CleanroomAdministerRepository(blkMock.prisma as never, blkMock.auditRepo as never),
      );
      await expect(
        svcBlk.administerDose(
          'dose-em-1',
          {
            scannedQrCode: 'SAMED-PAT-EM01',
            emergencyOverride: true,
            emergencyReason: 'Codigo rojo paro cardiorrespiratorio',
          },
          'enf-1',
        ),
      ).rejects.toThrow(ConflictException);
    }
  });

  it('TC-120: incluso con emergencyOverride=true se mantienen innegociables INV-002 (alergia), INV-003 (max 24h), INV-004 (duplicidad) e INV-005 (QR)', async () => {
    const payload = {
      scannedQrCode: 'SAMED-PAT-EM01',
      emergencyOverride: true,
      emergencyReason: 'Codigo rojo paro cardiorrespiratorio',
    };

    const allergyMock = makeEmergencyMocks({ allergies: ['Paracetamol'] });
    const svcAllergy = new CleanroomAdministerService(
      new CleanroomAdministerRepository(allergyMock.prisma as never, allergyMock.auditRepo as never),
    );
    await expect(svcAllergy.administerDose('dose-em-1', payload, 'enf-1')).rejects.toThrow(
      UnprocessableEntityException,
    );

    const maxMock = makeEmergencyMocks({ accumulated24h: 800 });
    const svcMax = new CleanroomAdministerService(
      new CleanroomAdministerRepository(maxMock.prisma as never, maxMock.auditRepo as never),
    );
    await expect(svcMax.administerDose('dose-em-1', payload, 'enf-1')).rejects.toThrow(
      UnprocessableEntityException,
    );

    const dupMock = makeEmergencyMocks({ doseStatus: DoseStatus.ADMINISTRADA });
    const svcDup = new CleanroomAdministerService(
      new CleanroomAdministerRepository(dupMock.prisma as never, dupMock.auditRepo as never),
    );
    await expect(svcDup.administerDose('dose-em-1', payload, 'enf-1')).rejects.toThrow(
      ConflictException,
    );

    const qrMock = makeEmergencyMocks();
    const svcQr = new CleanroomAdministerService(
      new CleanroomAdministerRepository(qrMock.prisma as never, qrMock.auditRepo as never),
    );
    await expect(
      svcQr.administerDose('dose-em-1', { ...payload, scannedQrCode: 'QR-INCORRECTO' }, 'enf-1'),
    ).rejects.toThrow(UnprocessableEntityException);
  });
});
