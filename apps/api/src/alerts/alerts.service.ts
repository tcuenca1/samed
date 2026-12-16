import { Injectable } from '@nestjs/common';
import { AlertType, DoseStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AlertsService {
  private readonly upcomingMin = Number(process.env.ALERT_UPCOMING_MINUTES ?? 15);
  private readonly delayedMin = Number(process.env.ALERT_DELAYED_MINUTES ?? 30);

  constructor(private readonly prisma: PrismaService) {}

  async listActive(patientId?: string) {
    const now = new Date();
    const upcomingLimit = new Date(now.getTime() + this.upcomingMin * 60 * 1000);
    const delayedLimit = new Date(now.getTime() - this.delayedMin * 60 * 1000);

    const pendingDoses = await this.prisma.scheduledDose.findMany({
      where: {
        status: { in: [DoseStatus.PROGRAMADA, DoseStatus.DISPENSADA] },
        ...(patientId ? { patientId } : {}),
        scheduledAt: { lte: upcomingLimit },
      },
      orderBy: { scheduledAt: 'asc' },
    });

    const alerts = [];
    for (const dose of pendingDoses) {
      let type: AlertType | null = null;
      let notifyPharmacy = false;

      if (dose.scheduledAt <= delayedLimit) {
        if (dose.status === DoseStatus.PROGRAMADA) {
          type = AlertType.ATRASADA_SIN_DISPENSAR;
          notifyPharmacy = true;
        } else {
          type = AlertType.ATRASADA;
        }
      } else if (dose.scheduledAt <= upcomingLimit && dose.scheduledAt >= delayedLimit) {
        type = AlertType.PROXIMA;
      }

      if (type) {
        alerts.push({
          id: dose.id,
          scheduledDoseId: dose.id,
          patientId: dose.patientId,
          type,
          notifyPharmacy,
          isResolved: false,
          triggeredAt: now.toISOString(),
        });
      }
    }

    return alerts;
  }
}
