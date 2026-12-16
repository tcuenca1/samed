import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { AuditResult, DoseStatus, PrescriptionStatus } from '@prisma/client';
import { CreateBatchRequest, DispenseDoseRequest } from '@samed/shared';
import { PrismaService } from '../prisma/prisma.service';
import { AuditRepository } from '../audit/audit.repository';

@Injectable()
export class PharmacyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditRepo: AuditRepository,
  ) {}

  async listBatches(medicationId?: string) {
    const batches = await this.prisma.medicationBatch.findMany({
      where: medicationId ? { medicationId } : undefined,
      orderBy: { expirationDate: 'asc' },
    });
    return batches.map((b) => ({
      id: b.id,
      medicationId: b.medicationId,
      lotNumber: b.lotNumber,
      quantityInitial: b.quantityInitial,
      quantityAvailable: b.quantityAvailable,
      expirationDate: b.expirationDate.toISOString().slice(0, 10),
    }));
  }

  async createBatch(dto: CreateBatchRequest, actorId: string) {
    const med = await this.prisma.medication.findUnique({ where: { id: dto.medicationId } });
    if (!med) {
      throw new NotFoundException({ code: 'MEDICATION_NOT_FOUND', message: 'Medicamento no encontrado.' });
    }

    const existing = await this.prisma.medicationBatch.findUnique({
      where: {
        medicationId_lotNumber: {
          medicationId: dto.medicationId,
          lotNumber: dto.lotNumber,
        },
      },
    });
    if (existing) {
      throw new ConflictException({
        code: 'BATCH_ALREADY_EXISTS',
        message: 'Ya existe un lote con ese numero para el medicamento.',
      });
    }

    const created = await this.prisma.medicationBatch.create({
      data: {
        medicationId: dto.medicationId,
        lotNumber: dto.lotNumber,
        quantityInitial: dto.quantityInitial,
        quantityAvailable: dto.quantityInitial,
        expirationDate: new Date(dto.expirationDate),
        registeredById: actorId,
      },
    });

    await this.auditRepo.createIndependent({
      userId: actorId,
      action: 'BATCH_CREATE',
      entityType: 'MedicationBatch',
      entityId: created.id,
      result: AuditResult.EXITO,
      metadata: { lotNumber: created.lotNumber, quantityInitial: created.quantityInitial },
    });

    return {
      id: created.id,
      medicationId: created.medicationId,
      lotNumber: created.lotNumber,
      quantityInitial: created.quantityInitial,
      quantityAvailable: created.quantityAvailable,
      expirationDate: created.expirationDate.toISOString().slice(0, 10),
    };
  }

  /**
   * Dispensación atómica FEFO con bloqueo pesimista FOR UPDATE (PN-04, RF-013, RNF-003).
   */
  async dispenseDose(doseId: string, dto: DispenseDoseRequest, actorId: string) {
    return this.prisma.$transaction(async (tx) => {
      const dose = await tx.scheduledDose.findUnique({
        where: { id: doseId },
        include: { prescription: true },
      });
      if (!dose) {
        throw new NotFoundException({ code: 'DOSE_NOT_FOUND', message: 'Dosis no encontrada.' });
      }
      if (dose.prescription.status !== PrescriptionStatus.VALIDADA) {
        throw new ConflictException({
          code: 'PRESCRIPTION_NOT_VALIDATED',
          message: 'Solo se pueden dispensar dosis de prescripciones VALIDADAS.',
        });
      }
      if (dose.status !== DoseStatus.PROGRAMADA) {
        throw new ConflictException({
          code: 'INVALID_DOSE_STATE',
          message: `La dosis debe estar PROGRAMADA para dispensarse (actual: ${dose.status}).`,
        });
      }

      // Selección FEFO o lote explícito con bloqueo FOR UPDATE
      const todayIso = new Date().toISOString().slice(0, 10);
      const lockedBatches = dto.batchId
        ? await tx.$queryRaw<Array<{ id: string; quantity_available: number; expiration_date: Date }>>`
            SELECT id, quantity_available, expiration_date
            FROM medication_batches
            WHERE id = ${dto.batchId}::uuid AND medication_id = ${dose.prescription.medicationId}::uuid
            FOR UPDATE
          `
        : await tx.$queryRaw<Array<{ id: string; quantity_available: number; expiration_date: Date }>>`
            SELECT id, quantity_available, expiration_date
            FROM medication_batches
            WHERE medication_id = ${dose.prescription.medicationId}::uuid
              AND quantity_available >= 1
              AND expiration_date >= ${todayIso}::date
            ORDER BY expiration_date ASC
            LIMIT 1
            FOR UPDATE
          `;

      const batch = lockedBatches[0];
      if (!batch) {
        throw new UnprocessableEntityException({
          code: 'NO_VALID_BATCH_AVAILABLE',
          message: 'No existe un lote vigente con stock disponible para dispensar.',
        });
      }
      if (batch.quantity_available < 1) {
        throw new UnprocessableEntityException({
          code: 'INSUFFICIENT_STOCK',
          message: 'El lote seleccionado no tiene stock disponible.',
        });
      }
      if (new Date(batch.expiration_date).toISOString().slice(0, 10) < todayIso) {
        throw new UnprocessableEntityException({
          code: 'BATCH_EXPIRED',
          message: 'No se permite dispensar un lote caducado.',
        });
      }

      await tx.medicationBatch.update({
        where: { id: batch.id },
        data: { quantityAvailable: { decrement: 1 } },
      });

      const updatedDose = await tx.scheduledDose.update({
        where: { id: doseId },
        data: {
          status: DoseStatus.DISPENSADA,
          batchId: batch.id,
          dispensedById: actorId,
          dispensedAt: new Date(),
          version: { increment: 1 },
        },
      });

      await this.auditRepo.createInTransaction(tx, {
        userId: actorId,
        patientId: dose.patientId,
        action: 'DOSE_DISPENSE',
        entityType: 'ScheduledDose',
        entityId: doseId,
        result: AuditResult.EXITO,
        metadata: { batchId: batch.id },
      });

      return {
        id: updatedDose.id,
        prescriptionId: updatedDose.prescriptionId,
        patientId: updatedDose.patientId,
        batchId: updatedDose.batchId,
        status: updatedDose.status,
        doseMg: Number(updatedDose.doseMg),
        scheduledAt: updatedDose.scheduledAt.toISOString(),
        dispensedAt: updatedDose.dispensedAt ? updatedDose.dispensedAt.toISOString() : null,
        omittedAt: null,
        omissionReason: null,
      };
    });
  }
}
