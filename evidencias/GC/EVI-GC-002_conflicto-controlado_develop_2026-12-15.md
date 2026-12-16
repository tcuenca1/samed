# EVI-GC-002 — Conflicto de integración controlado en `packages/shared/src/permisos.ts`

- **Fecha:** `2026-12-15`
- **Ramas:** `feat/permisos-seguridad` (PR #27, `fb94ebd`) vs `feat/permisos-auditoria` (`46f3bf5`) sobre ancestro `2c241d8` (`develop`).
- **Archivo en conflicto:** `packages/shared/src/permisos.ts` (`both modified`).
- **Resolución:** preservación íntegra de `listarPermisos(rol)` + `'prescriptions:read'` (`AUDITOR`) y `esRolClinico(rol)` (`RNF-108`).
- **Documento detallado:** `docs/08_versionamiento/Conflicto_Controlado_v1.md` (`CI-816`).
- **Verificación:** `packages/shared` build OK + `apps/api` Jest 5 suites / 18 passed.
