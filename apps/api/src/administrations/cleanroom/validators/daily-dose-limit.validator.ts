import { UnprocessableEntityException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

/**
 * INV-003 (RN-003, ESP-003, CA-03, CHK-CR2-04):
 * Aritmetica decimal exacta (Prisma.Decimal):
 *   S_24h + dosis_actual <= max_daily_dose_mg  (igualdad exacta permitida)
 */
export function assertDailyDoseWithinLimit(
  administeredLast24hMg: Prisma.Decimal,
  currentDoseMg: Prisma.Decimal,
  maxDailyDoseMg: Prisma.Decimal,
): void {
  const projected = administeredLast24hMg.plus(currentDoseMg);
  if (projected.greaterThan(maxDailyDoseMg)) {
    throw new UnprocessableEntityException({
      code: 'MAX_DAILY_DOSE_EXCEEDED',
      message: `Administracion bloqueada: excede dosis maxima diaria (${projected.toString()} mg > ${maxDailyDoseMg.toString()} mg).`,
      details: {
        accumulatedMg: Number(administeredLast24hMg),
        attemptedDoseMg: Number(currentDoseMg),
        projectedMg: Number(projected),
        maxDailyDoseMg: Number(maxDailyDoseMg),
      },
    });
  }
}
