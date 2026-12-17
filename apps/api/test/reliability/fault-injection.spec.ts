import { ConflictException, HttpStatus, InternalServerErrorException } from '@nestjs/common';
import { DoseStatus, Prisma, PrescriptionStatus } from '@prisma/client';
import { HealthController } from '../../src/health/health.controller';
import { InteractionsClientService } from '../../src/interactions-client/interactions-client.service';
import { CleanroomAdministerRepository } from '../../src/administrations/cleanroom/cleanroom-administer.repository';
import { CleanroomAdministerService } from '../../src/administrations/cleanroom/cleanroom-administer.service';

describe('Confiabilidad e Inyeccion de Fallos (TC-101..108 / FAL-001..008)', () => {
  it('TC-101/102 (FAL-001/002): doble envio o reintento tras caida produce 1 exito y 409 Conflict sin duplicados (RN-004, RNF-013)', async () => {
    let administered = false;
    const tx = {
      $queryRaw: jest.fn(async () => [{ id: 'dose-f1' }]),
      $executeRaw: jest.fn(async () => 1),
      scheduledDose: {
        findUnique: jest.fn(async () => ({
          id: 'dose-f1',
          prescriptionId: 'rx-f1',
          patientId: 'pat-f1',
          batchId: 'batch-f1',
          status: administered ? DoseStatus.ADMINISTRADA : DoseStatus.DISPENSADA,
          doseMg: new Prisma.Decimal(500),
          prescription: {
            id: 'rx-f1',
            status: PrescriptionStatus.VALIDADA,
            medication: {
              id: 'med-f1',
              activeIngredient: 'paracetamol',
              maxDailyDoseMg: new Prisma.Decimal(4000),
            },
          },
          patient: { id: 'pat-f1', qrCode: 'SAMED-PAT-0001' },
        })),
        update: jest.fn(async () => {
          administered = true;
          return { id: 'dose-f1', status: DoseStatus.ADMINISTRADA };
        }),
        count: jest.fn(async () => 1),
      },
      allergy: { findMany: jest.fn(async () => []) },
      doseAdministration: {
        findMany: jest.fn(async () => []),
        create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => ({
          id: 'adm-f1',
          ...data,
        })),
      },
      prescription: { updateMany: jest.fn(async () => ({ count: 0 })) },
    };

    const prisma = { $transaction: jest.fn(async (cb: (c: typeof tx) => Promise<unknown>) => cb(tx)) };
    const auditRepo = {
      createInTransaction: jest.fn(async () => ({ id: 'aud-f1' })),
      createIndependent: jest.fn(async () => ({ id: 'aud-blk' })),
    };
    const svc = new CleanroomAdministerService(
      new CleanroomAdministerRepository(prisma as never, auditRepo as never),
    );

    const first = await svc.administerDose('dose-f1', { scannedQrCode: 'SAMED-PAT-0001' }, 'enf-1');
    expect(first.id).toBe('adm-f1');

    await expect(
      svc.administerDose('dose-f1', { scannedQrCode: 'SAMED-PAT-0001' }, 'enf-1'),
    ).rejects.toThrow(ConflictException);
  });

  it('TC-103 (FAL-003): caida o timeout > 3 s del servicio externo de interacciones degrada con aviso sin bloquear (RF-029)', async () => {
    process.env.INTERACTIONS_SERVICE_URL = 'http://127.0.0.1:59998';
    process.env.INTERACTIONS_TIMEOUT_MS = '250';
    const client = new InteractionsClientService();
    const start = Date.now();
    const res = await client.checkInteractions(['warfarina', 'ibuprofeno']);
    const elapsed = Date.now() - start;

    expect(res.available).toBe(false);
    expect(res.warning).toBe('interacciones no verificadas');
    expect(elapsed).toBeLessThan(3000);
  });

  it('TC-104/106 (FAL-004/006): colision concurrente fisica P2002 se traduce a 409 Conflict controlado (nunca 500)', async () => {
    const prisma = {
      $transaction: jest.fn(async () => {
        const err = new Error('Unique constraint') as Error & { code: string };
        err.code = 'P2002';
        throw err;
      }),
    };
    const auditRepo = {
      createInTransaction: jest.fn(),
      createIndependent: jest.fn(async () => ({ id: 'aud-blk' })),
    };
    const svc = new CleanroomAdministerService(
      new CleanroomAdministerRepository(prisma as never, auditRepo as never),
    );

    await expect(
      svc.administerDose('dose-f4', { scannedQrCode: 'SAMED-PAT-0001' }, 'enf-1'),
    ).rejects.toThrow(ConflictException);
  });

  it('TC-105 (FAL-005): fallo de escritura en audit_logs revierte transaccion y devuelve 500 AUDIT_WRITE_FAILED (RN-006)', async () => {
    const tx = {
      $queryRaw: jest.fn(async () => [{ id: 'dose-f5' }]),
      $executeRaw: jest.fn(async () => 1),
      scheduledDose: {
        findUnique: jest.fn(async () => ({
          id: 'dose-f5',
          prescriptionId: 'rx-f5',
          patientId: 'pat-f5',
          batchId: 'batch-f5',
          status: DoseStatus.DISPENSADA,
          doseMg: new Prisma.Decimal(500),
          prescription: {
            id: 'rx-f5',
            status: PrescriptionStatus.VALIDADA,
            medication: {
              id: 'med-f5',
              activeIngredient: 'paracetamol',
              maxDailyDoseMg: new Prisma.Decimal(4000),
            },
          },
          patient: { id: 'pat-f5', qrCode: 'SAMED-PAT-0001' },
        })),
        update: jest.fn(),
        count: jest.fn(),
      },
      allergy: { findMany: jest.fn(async () => []) },
      doseAdministration: { findMany: jest.fn(async () => []), create: jest.fn() },
    };
    const prisma = { $transaction: jest.fn(async (cb: (c: typeof tx) => Promise<unknown>) => cb(tx)) };
    const auditRepo = {
      createInTransaction: jest.fn(async () => {
        throw new Error('AUDIT_STORAGE_OFFLINE');
      }),
      createIndependent: jest.fn(),
    };
    const svc = new CleanroomAdministerService(
      new CleanroomAdministerRepository(prisma as never, auditRepo as never),
    );

    await expect(
      svc.administerDose('dose-f5', { scannedQrCode: 'SAMED-PAT-0001' }, 'enf-1'),
    ).rejects.toThrow(InternalServerErrorException);
    expect(tx.doseAdministration.create).not.toHaveBeenCalled();
    expect(tx.scheduledDose.update).not.toHaveBeenCalled();
  });

  it('TC-107/108 (FAL-007/008): /health reporta 503 degraded si cae PostgreSQL y vuelve a 200 ok al recuperarse (RF-037, MET-001)', async () => {
    let dbUp = false;
    const prisma = {
      $queryRaw: jest.fn(async () => {
        if (!dbUp) throw new Error('ECONNREFUSED');
        return [{ '?column?': 1 }];
      }),
    };
    const controller = new HealthController(prisma as never);
    const makeRes = () => {
      const state: { status?: number; body?: unknown } = {};
      return {
        state,
        status(code: number) {
          state.status = code;
          return this;
        },
        json(payload: unknown) {
          state.body = payload;
          return this;
        },
      };
    };

    const resDown = makeRes();
    await controller.check(resDown as never);
    expect(resDown.state.status).toBe(HttpStatus.SERVICE_UNAVAILABLE);
    expect((resDown.state.body as { status: string }).status).toBe('degraded');

    dbUp = true;
    const resUp = makeRes();
    await controller.check(resUp as never);
    expect(resUp.state.status).toBe(HttpStatus.OK);
    expect((resUp.state.body as { status: string }).status).toBe('ok');
  });
});
