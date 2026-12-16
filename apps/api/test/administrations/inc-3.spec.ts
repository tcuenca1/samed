import { ConflictException, InternalServerErrorException } from '@nestjs/common';
import { DoseStatus, Prisma, PrescriptionStatus } from '@prisma/client';
import { CleanroomAdministerRepository } from '../../src/administrations/cleanroom/cleanroom-administer.repository';
import { CleanroomAdministerService } from '../../src/administrations/cleanroom/cleanroom-administer.service';

function makeTransactionalMocks(options: {
  remainingAfterAdmin?: number;
  failAuditWrite?: boolean;
  simulateP2002?: boolean;
  initialDoseStatus?: DoseStatus;
}) {
  let doseStatus = options.initialDoseStatus ?? DoseStatus.DISPENSADA;
  let rxStatus: PrescriptionStatus = PrescriptionStatus.VALIDADA;
  const createdAdmins: unknown[] = [];

  const tx = {
    $queryRaw: jest.fn(async () => [{ id: 'dose-3' }]),
    $executeRaw: jest.fn(async () => 1),
    scheduledDose: {
      findUnique: jest.fn(async () => ({
        id: 'dose-3',
        prescriptionId: 'rx-3',
        patientId: 'pat-3',
        batchId: 'batch-3',
        status: doseStatus,
        doseMg: new Prisma.Decimal(500),
        prescription: {
          id: 'rx-3',
          status: rxStatus,
          medication: {
            id: 'med-3',
            activeIngredient: 'paracetamol',
            maxDailyDoseMg: new Prisma.Decimal(4000),
          },
        },
        patient: { id: 'pat-3', qrCode: 'SAMED-PAT-0003' },
      })),
      update: jest.fn(async ({ data }: { data: { status: DoseStatus } }) => {
        doseStatus = data.status;
        return { id: 'dose-3', status: doseStatus };
      }),
      count: jest.fn(async () => options.remainingAfterAdmin ?? 0),
    },
    allergy: {
      findMany: jest.fn(async () => []),
    },
    doseAdministration: {
      findMany: jest.fn(async () => []),
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
        if (options.simulateP2002) {
          const err = new Error('Unique constraint failed') as Error & { code: string };
          err.code = 'P2002';
          throw err;
        }
        const rec = { id: 'adm-3', ...data };
        createdAdmins.push(rec);
        return rec;
      }),
    },
    prescription: {
      updateMany: jest.fn(async ({ data }: { data: { status: PrescriptionStatus } }) => {
        rxStatus = data.status;
        return { count: 1 };
      }),
    },
  };

  const prisma = {
    $transaction: jest.fn(async (cb: (client: typeof tx) => Promise<unknown>) => cb(tx)),
  };

  const auditRepo = {
    createInTransaction: jest.fn(async () => {
      if (options.failAuditWrite) {
        throw new Error('DB_AUDIT_DISK_FULL');
      }
      return { id: 'aud-3' };
    }),
    createIndependent: jest.fn(async () => ({ id: 'aud-blk' })),
  };

  return {
    tx,
    prisma,
    auditRepo,
    getState: () => ({ doseStatus, rxStatus, createdAdmins }),
  };
}

describe('Cleanroom INC-CR-3 (TC-116, TC-117, TC-118)', () => {
  it('TC-116: INV-004 bloquea doble administracion (ya ADMINISTRADA y colision P2002 -> 409 Conflict)', async () => {
    const alreadyMock = makeTransactionalMocks({ initialDoseStatus: DoseStatus.ADMINISTRADA });
    const repo1 = new CleanroomAdministerRepository(alreadyMock.prisma as never, alreadyMock.auditRepo as never);
    const svc1 = new CleanroomAdministerService(repo1);

    await expect(
      svc1.administerDose('dose-3', { scannedQrCode: 'SAMED-PAT-0003' }, 'enf-1'),
    ).rejects.toThrow(ConflictException);
    expect(alreadyMock.auditRepo.createIndependent).toHaveBeenCalledTimes(1);

    const p2002Mock = makeTransactionalMocks({ simulateP2002: true });
    const repo2 = new CleanroomAdministerRepository(p2002Mock.prisma as never, p2002Mock.auditRepo as never);
    const svc2 = new CleanroomAdministerService(repo2);

    await expect(
      svc2.administerDose('dose-3', { scannedQrCode: 'SAMED-PAT-0003' }, 'enf-1'),
    ).rejects.toThrow(ConflictException);
    expect(p2002Mock.auditRepo.createIndependent).toHaveBeenCalledTimes(1);
  });

  it('TC-117: INV-006 / H-18 fallo de auditoria revierte transaccion y responde 500 AUDIT_WRITE_FAILED', async () => {
    const mock = makeTransactionalMocks({ failAuditWrite: true });
    const repo = new CleanroomAdministerRepository(mock.prisma as never, mock.auditRepo as never);
    const svc = new CleanroomAdministerService(repo);

    try {
      await svc.administerDose('dose-3', { scannedQrCode: 'SAMED-PAT-0003' }, 'enf-1');
      fail('Debio fallar por AUDIT_WRITE_FAILED');
    } catch (err: unknown) {
      expect(err).toBeInstanceOf(InternalServerErrorException);
      const body = (err as InternalServerErrorException).getResponse() as { code?: string };
      expect(body.code).toBe('AUDIT_WRITE_FAILED');
    }

    const state = mock.getState();
    expect(state.doseStatus).toBe(DoseStatus.DISPENSADA);
    expect(state.createdAdmins.length).toBe(0);
    expect(state.rxStatus).toBe(PrescriptionStatus.VALIDADA);
  });

  it('TC-118: cierra prescripcion a COMPLETADA solo cuando remaining === 0 (CHK-CR3-05)', async () => {
    const partialMock = makeTransactionalMocks({ remainingAfterAdmin: 1 });
    const repoPartial = new CleanroomAdministerRepository(partialMock.prisma as never, partialMock.auditRepo as never);
    const svcPartial = new CleanroomAdministerService(repoPartial);
    await svcPartial.administerDose('dose-3', { scannedQrCode: 'SAMED-PAT-0003' }, 'enf-1');
    expect(partialMock.getState().rxStatus).toBe(PrescriptionStatus.VALIDADA);

    const finalMock = makeTransactionalMocks({ remainingAfterAdmin: 0 });
    const repoFinal = new CleanroomAdministerRepository(finalMock.prisma as never, finalMock.auditRepo as never);
    const svcFinal = new CleanroomAdministerService(repoFinal);
    await svcFinal.administerDose('dose-3', { scannedQrCode: 'SAMED-PAT-0003' }, 'enf-1');
    expect(finalMock.getState().rxStatus).toBe(PrescriptionStatus.COMPLETADA);
  });
});
