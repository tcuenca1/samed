import { UnprocessableEntityException } from '@nestjs/common';
import { normalizeActiveIngredient } from '@samed/shared';

/**
 * INV-002 (RN-002, ESP-002, CA-02, CHK-CR2-01, CHK-CR2-02):
 * Re-evalua alergias vigentes del paciente en el instante de administrar.
 */
export function assertNoActiveAllergy(
  patientAllergies: readonly string[],
  medicationActiveIngredient: string,
): void {
  const target = normalizeActiveIngredient(medicationActiveIngredient);
  const conflict = patientAllergies.some(
    (ing) => normalizeActiveIngredient(ing) === target,
  );
  if (conflict) {
    throw new UnprocessableEntityException({
      code: 'ALLERGY_BLOCKED',
      message: `Administracion bloqueada: el paciente presenta alergia activa al principio activo ${medicationActiveIngredient}.`,
      details: { activeIngredient: target },
    });
  }
}
