# Demostración de qué cambió y qué permaneció estable — `v1.0.0` (LB-1) → `v1.1.0` (LB-2)

- **ID:** `CI-818` · **Fecha:** 2026-12-16 · **Responsable:** Terry Cuenca (`tcuenca1`)
- **Rama controlada:** `rfc/RFC-001-mfa` (creada desde el tag `v1.0.0`, commit `bfd90b0`)
- **Cambio controlado:** `RFC-001` (Autenticación multifactor TOTP RFC 6238 *step-up* en las 5 operaciones críticas)
- **Cómo reproducir:** `git diff v1.0.0 v1.1.0 --stat`

---

## 1. Salida literal de `git diff v1.0.0..rfc/RFC-001-mfa --stat`

```text
 apps/api/prisma/migrations/20261216220000_add_mfa_rfc001/migration.sql |  10 +
 apps/api/prisma/schema.prisma                                          |  16 +-
 apps/api/prisma/seed.ts                                                |  21 +-
 apps/api/src/administrations/administrations.controller.ts             |   3 +-
 apps/api/src/auth/auth.controller.ts                                   |  44 +++-
 apps/api/src/auth/auth.module.ts                                       |   6 +-
 apps/api/src/auth/auth.service.ts                                      |   4 +
 apps/api/src/auth/guards/mfa.guard.ts                                  |  54 ++++
 apps/api/src/auth/mfa.service.ts                                       | 278 ++++++++++++++++++++
 apps/api/src/auth/totp.util.ts                                         | 141 +++++++++++
 apps/api/src/common/auth/auth.types.ts                                 |   4 +
 apps/api/src/pharmacy/pharmacy.controller.ts                           |   3 +-
 apps/api/src/prescriptions/prescriptions.controller.ts                 |   4 +-
 apps/api/src/users/users.controller.ts                                 |   4 +-
 apps/api/test/security/mfa-rfc001.spec.ts                              | 242 ++++++++++++++++++
 apps/mobile/App.tsx                                                    |  53 ++++
 apps/mobile/src/__tests__/mobile-guards.spec.ts                        |  22 ++
 apps/mobile/src/features/auth/mfa-guard.ts                             |  34 +++
 apps/mobile/src/services/api.ts                                        |  16 ++
 apps/web/src/__tests__/mfa-stepup.test.tsx                             |  78 ++++++
 apps/web/src/auth/AuthContext.tsx                                      |  56 ++++-
 apps/web/src/components/Layout.tsx                                     |  11 +-
 apps/web/src/components/MfaStepUpModal.tsx                             |  97 +++++++
 apps/web/src/lib/api.ts                                                |  34 ++-
 apps/web/src/lib/types.ts                                              |  17 +-
 docs/02_seguridad/Matriz_Seguridad_v2.md                               |  37 +++
 docs/05_especificacion/Especificacion_Formal_v3.md                     |  68 +++++
 docs/06_modelo_verificacion/Expediente_Verificacion_v3.md              |  30 +++
 docs/06_modelo_verificacion/samed_admin_dosis_v3.als                   | 279 +++++++++++++++++++++
 docs/09_cambios/RFC-001/RFC-001.md                                     |  81 ++++++
 docs/10_metricas/Comparacion_v1.0.0_v1.1.0.md                          |  27 ++
 docs/10_metricas/Reporte_Metricas_v1.1.0.md                            |  16 ++
 docs/11_matrices/v1.1.0/Matriz_Maestra_v1.1.0.xlsx                     | Bin 0 -> 54091 bytes
 docs/12_pruebas/Ejecuciones_v1.1.0.md                                  |  43 ++++
 evidencias/CAR/EVI-CAR-002_k6-carga_v1.1.0_2026-12-16.txt              | 148 +++++++++++
 evidencias/MET/v1.1.0/* (8 archivos)                                   | 157 +++++++++++
 evidencias/MOD/EVI-MOD-003_alloy-rfc001_v1.1.0_2026-12-16.txt          |  14 ++
 evidencias/PRU/EVI-PRU-002_regresion-v1.1.0_2026-12-16.txt             |  75 ++++++
 evidencias/Registro_Evidencias.md                                      |   4 +
 evidencias/SEG/EVI-SEG-002_mfa-rfc001_v1.1.0_2026-12-16.txt            |  28 +++
 packages/shared/openapi.yaml                                           |  40 ++-
 packages/shared/src/schemas.ts                                         |  17 ++
 49 files changed, 2289 insertions(+), 27 deletions(-)
```

---

## 2. Verificación de estabilidad (lo que NO cambió y sigue pasando regresión 100 %)

1. **Núcleo crítico Cleanroom (`apps/api/src/administrations/cleanroom/`):** **0 archivos modificados**, `401` LOC idénticas a `v1.0.0`, `0.0 DEF/KLOC`, certificación `N = 100` en verde (`100/100`).
2. **Módulos de dominio no afectados:** `patients`, `medications`, `alerts`, `audit`, `reports`, `health`, `interactions-client` — **0 líneas modificadas**.
3. **Tablas clínicas en PostgreSQL:** `patients`, `allergies`, `medications`, `prescriptions`, `medication_batches`, `scheduled_doses`, `dose_administrations`, `audit_logs`, `alerts` — **sin alteración de esquema ni pérdida de datos** (migración estrictamente aditiva solo en `users` y `refresh_tokens`).
4. **Regresión de requisitos previos (`MET-010 = 100.0 %`):** `32/32` pruebas API previas + `34/34` pruebas Web previas + `2/2` guardias móviles previas siguen pasando al 100 % junto con los `12` nuevos casos de MFA (`80/80` total).
