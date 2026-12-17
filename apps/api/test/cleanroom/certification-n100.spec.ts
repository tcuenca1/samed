import {
  ConflictException,
  InternalServerErrorException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { DoseStatus, Prisma, PrescriptionStatus } from '@prisma/client';
import { CleanroomAdministerRepository } from '../../src/administrations/cleanroom/cleanroom-administer.repository';
import { CleanroomAdministerService } from '../../src/administrations/cleanroom/cleanroom-administer.service';

type ScenarioKind = 'CA-00' | 'CA-01' | 'CA-02' | 'CA-03' | 'CA-04' | 'CA-05' | 'CA-06';

function runScenario(kind: ScenarioKind, index: number) {
  const doseId = `cert-dose-${kind}-${index}`;
  const qrExpected = `SAMED-CERT-${index.toString().padStart(3, '0')}`;
  const scannedQr = kind === 'CA-05' ? 'SAMED-QR-INCORRECTO' : qrExpected;

  const rxStatus = kind === 'CA-01' ? PrescriptionStatus.SUSPENDIDA : PrescriptionStatus.VALIDADA;
  const doseStatus = kind === 'CA-04' ? DoseStatus.ADMINISTRADA : DoseStatus.DISPENSADA;
  const allergies = kind === 'CA-02' ? ['paracetamol'] : [];
  const accumulated = kind === 'CA-03' ? 3800 : 1000;

  const tx = {
    $queryRaw: jest.fn(async () => [{ id: doseId }]),
    $executeRaw: jest.fn(async () => 1),
    scheduledDose: {
      findUnique: jest.fn(async () => ({
        id: doseId,
        prescriptionId: `rx-${index}`,
        patientId: `pat-${index}`,
        batchId: 'batch-cert',
        status: doseStatus,
        doseMg: new Prisma.Decimal(500),
        prescription: {
          id: `rx-${index}`,
          status: rxStatus,
          medication: {
            id: 'med-par',
            activeIngredient: 'paracetamol',
            maxDailyDoseMg: new Prisma.Decimal(4000),
          },
        },
        patient: { id: `pat-${index}`, qrCode: qrExpected },
      })),
      update: jest.fn(async () => ({ id: doseId, status: DoseStatus.ADMINISTRADA })),
      count: jest.fn(async () => 1),
    },
    allergy: {
      findMany: jest.fn(async () => allergies.map((a) => ({ activeIngredient: a }))),
    },
    doseAdministration: {
      findMany: jest.fn(async () => [
        {
          doseMg: new Prisma.Decimal(accumulated),
          scheduledDose: { prescription: { medication: { activeIngredient: 'paracetamol' } } },
        },
      ]),
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => ({
        id: `adm-${index}`,
        ...data,
      })),
    },
    prescription: { updateMany: jest.fn(async () => ({ count: 0 })) },
  };

  const prisma = { $transaction: jest.fn(async (cb: (c: typeof tx) => Promise<unknown>) => cb(tx)) };
  const auditRepo = {
    createInTransaction: jest.fn(async () => {
      if (kind === 'CA-06') throw new Error('INJECTED_AUDIT_FAILURE');
      return { id: `aud-${index}` };
    }),
    createIndependent: jest.fn(async () => ({ id: `aud-blk-${index}` })),
  };

  const svc = new CleanroomAdministerService(
    new CleanroomAdministerRepository(prisma as never, auditRepo as never),
  );

  return { svc, doseId, scannedQr, tx };
}

describe('Certificacion estadistica Cleanroom N=100 (Plan_Certificacion_v1, TC-301..312, MET-010)', () => {
  const distribution: Array<{ kind: ScenarioKind; count: number }> = [
    { kind: 'CA-00', count: 70 },
    { kind: 'CA-01', count: 5 },
    { kind: 'CA-02', count: 5 },
    { kind: 'CA-03', count: 5 },
    { kind: 'CA-04', count: 5 },
    { kind: 'CA-05', count: 5 },
    { kind: 'CA-06', count: 5 },
  ];

  it('ejecuta muestra completa N=100 (70% CA-00 + 30% CA-01..CA-06) con 100/100 conformes y 0 fallos criticos', async () => {
    let total = 0;
    let passed = 0;

    for (const bucket of distribution) {
      for (let i = 0; i < bucket.count; i++) {
        total++;
        const { svc, doseId, scannedQr, tx } = runScenario(bucket.kind, total);

        if (bucket.kind === 'CA-00') {
          const res = await svc.administerDose(doseId, { scannedQrCode: scannedQr }, 'enf-cert');
          expect(res.auditLogId).toBeTruthy();
          expect(tx.doseAdministration.create).toHaveBeenCalledTimes(1);
          passed++;
        } else if (bucket.kind === 'CA-01' || bucket.kind === 'CA-04') {
          await expect(
            svc.administerDose(doseId, { scannedQrCode: scannedQr }, 'enf-cert'),
          ).rejects.toThrow(ConflictException);
          expect(tx.doseAdministration.create).not.toHaveBeenCalled();
          passed++;
        } else if (bucket.kind === 'CA-02' || bucket.kind === 'CA-03' || bucket.kind === 'CA-05') {
          await expect(
            svc.administerDose(doseId, { scannedQrCode: scannedQr }, 'enf-cert'),
          ).rejects.toThrow(UnprocessableEntityException);
          expect(tx.doseAdministration.create).not.toHaveBeenCalled();
          passed++;
        } else if (bucket.kind === 'CA-06') {
          await expect(
            svc.administerDose(doseId, { scannedQrCode: scannedQr }, 'enf-cert'),
          ).rejects.toThrow(InternalServerErrorException);
          expect(tx.doseAdministration.create).not.toHaveBeenCalled();
          passed++;
        }
      }
    }

    expect(total).toBe(100);
    expect(passed).toBe(100);
  });
});
