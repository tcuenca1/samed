# Registro de errores y lecciones

ID: CI-811 · Versión: v1 · Fecha: 2026-12-15 · Dueño: Terry · Estado: En revisión

| ERR | Etapa inyectada | Etapa detectada | Origen | Artefacto | Detección | Corrección | Lección |
|---|---|---|---|---|---|---|---|
| ERR-001 | Etapa 0 | Etapa 0 | Agente (Claude) | Primeras instrucciones de Etapa 1 (remitían a archivos solo en el OneDrive de Terry y eran vagas, ej. Neyls "revisa los RNF" sin indicar cuáles) | Revisión de Terry | Instrucciones reescritas autocontenidas + PR #3 con `docs/00_proyecto/` | **LEC-001:** Toda instrucción debe ser autocontenida y pegable en una IA web sin acceso al repositorio. |
| ERR-002 | Etapa 0 | Etapa 0 | Agente | Primer commit de `main` con autor "Claude" y mensaje con "Etapa 0" | Revisión de Terry | Historia reescrita con autorización explícita de Terry (`force push`); autor `tcuenca1`, Claude coautor | **LEC-002:** Autor = quien dirige; IA solo coautor; nunca mencionar etapas en commits (regla en `AGENTS.md`). |
| ERR-003 | Etapa 0 | Etapa 0 | Integración | PR #1 (`docs(agentes): reglas de commits`) cerrado sin fusionar al reescribir la historia | GitHub | Reabierto como PR #2 | **LEC-003:** Reescribir historia rompe PR abiertos; evitar `force push` salvo autorización explícita. |
| ERR-004 | Etapa 0 | Etapa 0 | Agente (coordinación entre hilos) | Borradores de GC creados por un hilo paralelo con numeración CI distinta (`CI-001..CI-042` vs. por categoría) | Revisión en el hilo de Terry | Se adoptó la numeración del repositorio (PR #4) | **LEC-004:** Un solo dueño por artefacto; revisar el repositorio antes de crear borradores. |
| ERR-005 | Etapa 0 | Etapa 0 | Especificación / gobernanza | Documentos de Etapa 0 con nombre del repositorio inconsistente (`samed`, `samed-mision-critica`, `mision-critica`) | Revisión de hilos de Etapa 0 | Se fijó `samed` | **LEC-005:** Fijar nombres en un acta antes de repartir instrucciones. |
| ERR-006 | Etapa 0 | Etapa 0 | Herramienta | Plantilla en OneDrive (`_github_renombrar_a_.github`) porque la herramienta de Claude no podía escribir carpetas `.github` en OneDrive | Claude | Se subió `.github` directo al repositorio | **LEC-006:** Informativo — subir carpetas ocultas como `.github` directamente al repositorio cuando la herramienta no pueda crearlas en OneDrive. |
| ERR-007 | Etapa 4 | Etapa 4 | Infraestructura local | Puerto `5432` ocupado por PostgreSQL nativo en Windows provocaba `P1000` al migrar contra el contenedor Docker | Ejecución de `prisma migrate dev` | Se reasignó puerto host a `5433` en `.env.example` e `infra/docker-compose.yml` | **LEC-007:** Exponer el contenedor PostgreSQL local en un puerto dedicado (`5433`) evita colisiones con servicios nativos del host. |

## Registro de commits subidos a pedido de otro integrante (`Guia_Git_Equipo_v1.md` §3)

| Fecha | Commit | Rama / PR | Autor atribuido | Subido por | Motivo |
|---|---|---|---|---|---|
| 2026-12-15 | `d0c232c` | `docs/arquitectura-datos` (PR #8) | `German Ordoñez <ordonezgerman1450@gmail.com>` (`@German1450`) | Terry Cuenca (`@tcuenca1`) | Subido por Terry a pedido de Germán para cierre de `lb-req-1.0` |
| 2026-12-15 | `c761a18` | `docs/seguridad-rnf` (PR #6) | `TheBat849 <merchanrafa3l@gmail.com>` (`@TheBat849`) | Terry Cuenca (`@tcuenca1`) | Subido por Terry a pedido de Neyls para cierre de `lb-req-1.0` |
| 2026-12-15 | `54a2815` | `docs/seguridad-matrices` | `TheBat849 <merchanrafa3l@gmail.com>` (`@TheBat849`) | Terry Cuenca (`@tcuenca1`) | Subido por Terry a pedido de Neyls (matrices de seguridad CI-203/CI-204) |
| 2026-12-15 | `d7d5fb5` | `docs/confiabilidad-escenarios` | `German Ordoñez <ordonezgerman1450@gmail.com>` (`@German1450`) | Terry Cuenca (`@tcuenca1`) | Subido por Terry a pedido de Germán (escenarios y plan de fallos CI-301) |
| 2026-12-15 | `1492136` | `docs/modelo-alloy-verificacion` | `TheBat849 <merchanrafa3l@gmail.com>` (`@TheBat849`) | Terry Cuenca (`@tcuenca1`) | Subido por Terry a pedido de Neyls (modelo Alloy 6 y expediente CI-501/CI-502) |
| 2026-12-15 | `5249ef5` | `docs/cleanroom-incrementos` | `German Ordoñez <ordonezgerman1450@gmail.com>` (`@German1450`) | Terry Cuenca (`@tcuenca1`) | Subido por Terry a pedido de Germán (plan de incrementos Cleanroom CI-401) |
| 2026-12-15 | `657c833` | `feat/api-core-prisma` (PR #21) | `German Ordoñez <ordonezgerman1450@gmail.com>` (`@German1450`) | Terry Cuenca (`@tcuenca1`) | Subido por Terry a pedido de Germán (`packages/shared`, `apps/api` core, Prisma + seed, Docker, manual) |
| 2026-12-15 | `ad3fcb6` | `feat/auth-rbac-api` (PR #22) | `TheBat849 <merchanrafa3l@gmail.com>` (`@TheBat849`) | Terry Cuenca (`@tcuenca1`) | Subido por Terry a pedido de Neyls (Auth JWT 30 min, lockout 429, RBAC global, `TC-201..208`) |
| 2026-12-15 | `a8db2b1`, `674d91a`, `c8884f1` | `feat/cleanroom-inc-1..3` (PRs #23, #24, #25) | `German Ordoñez <ordonezgerman1450@gmail.com>` (`@German1450`) | Terry Cuenca (`@tcuenca1`) | Subido por Terry a pedido de Germán (Cleanroom `INC-CR-1..3`, tags `inc-1`, `inc-2`, `inc-3`, `TC-110..118`) |
| 2026-12-15 | `3269c0b` | `feat/mobile-pn05-pn06` (PR #26) | `TheBat849 <merchanrafa3l@gmail.com>` (`@TheBat849`) | Terry Cuenca (`@tcuenca1`) | Subido por Terry a pedido de Neyls (App móvil Expo Android `CI-603`, `OfflineGuard`, `InactivityGuard`) |
| 2026-12-15 | `fb94ebd` | `feat/permisos-seguridad` (PR #27) | `TheBat849 <merchanrafa3l@gmail.com>` (`@TheBat849`) | Terry Cuenca (`@tcuenca1`) | Subido por Terry a pedido de Neyls (`esRolClinico` en `permisos.ts` para conflicto controlado `CI-816`) |
| 2026-12-15 | `fc87e71` | `docs/inc-001-alloy-v2` (PR #33) | `TheBat849 <merchanrafa3l@gmail.com>` (`@TheBat849`) | Terry Cuenca (`@tcuenca1`) | Subido por Terry a pedido de Neyls (Alloy 6 v2, contraejemplo `PRO-001` y `EVI-MOD-002`) |
| 2026-12-15 | `0f15c9a` | `feat/inc-001-emergencia-api` (PR #34) | `German Ordoñez <ordonezgerman1450@gmail.com>` (`@German1450`) | Terry Cuenca (`@tcuenca1`) | Subido por Terry a pedido de Germán (flujo acotado `RF-034`, `INV-007` y `TC-119..120`) |
| 2026-12-16 | `4bda120` | `test/confiabilidad-carga-v1` (PR #37) | `German Ordoñez <ordonezgerman1450@gmail.com>` (`@German1450`) | Terry Cuenca (`@tcuenca1`) | Subido por Terry a pedido de Germán (`TC-101..108`, carga `k6` `EVI-CAR-001`, sondeo `/health`) |
| 2026-12-16 | `ea1d47e` | `test/seguridad-movil-v1` (PR #38) | `TheBat849 <merchanrafa3l@gmail.com>` (`@TheBat849`) | Terry Cuenca (`@tcuenca1`) | Subido por Terry a pedido de Neyls (`TC-209..214`, `EVI-SEG-001`, capturas Android `EVI-ENT-002/003`) |
