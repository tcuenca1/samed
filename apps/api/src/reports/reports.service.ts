import { Injectable } from '@nestjs/common';
import { DoseStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ReportsService {
  private readonly delayedMin = Number(process.env.ALERT_DELAYED_MINUTES ?? 30);

  constructor(private readonly prisma: PrismaService) {}

  async dashboard(from?: Date, to?: Date) {
    const toDate = to ?? new Date();
    const fromDate = from ?? new Date(toDate.getTime() - 24 * 60 * 60 * 1000);
    const delayedCutoff = new Date(Date.now() - this.delayedMin * 60 * 1000);

    const [administeredCount, omittedCount, delayedCount] = await Promise.all([
      this.prisma.doseAdministration.count({
        where: { administeredAt: { gte: fromDate, lte: toDate } },
      }),
      this.prisma.scheduledDose.count({
        where: {
          status: DoseStatus.OMITIDA,
          omittedAt: { gte: fromDate, lte: toDate },
        },
      }),
      this.prisma.scheduledDose.count({
        where: {
          status: { in: [DoseStatus.PROGRAMADA, DoseStatus.DISPENSADA] },
          scheduledAt: { gte: fromDate, lte: delayedCutoff < toDate ? delayedCutoff : toDate },
        },
      }),
    ]);

    return {
      from: fromDate.toISOString(),
      to: toDate.toISOString(),
      administeredCount,
      omittedCount,
      delayedCount,
    };
  }
}
