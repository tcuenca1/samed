# Registro de evidencias — SAMed

ID: CI-812 · Versión: lb-req-1.0 · Fecha: 2026-12-15 · Dueño: Terry · Estado: Aprobado

Regla de calidad (`docs/00_proyecto/Plan_Evidencias.md` y `docs/07_configuracion/Convencion_IDs.md` §6): toda evidencia debe ligarse a la versión evaluada (tag o commit corto), indicar ambiente, fecha, pasos para repetir, esperado vs. obtenido e IDs respaldados. Sin evidencia válida no hay veredicto ("Sin evidencia").

| ID | Tipo | Descripción | Versión | Ambiente | Fecha | Cómo repetir | Esperado | Obtenido | IDs que respalda | Archivo | Estado |
|---|---|---|---|---|---|---|---|---|---|---|---|
| EVI-GC-001 | GC | Cierre de línea base `lb-req-1.0`, protección de ramas (`main`, `develop`), historial de PRs #2–#8 y `CODEOWNERS` | `lb-req-1.0` | GitHub (`tcuenca1/samed`) + Docker 29.7.2 | 2026-12-15 | `gh api repos/tcuenca1/samed/branches/{main,develop}/protection`, `gh pr list --state merged`, `git tag -l lb-req-1.0` | Ramas `main` y `develop` protegidas con PR + `secretos` (`gitleaks`), PRs #2–#8 fusionados en verde, tag `lb-req-1.0` creado | Ramas protegidas (`secretos`, `allow_force_pushes: false`), PRs #2–#8 fusionados en verde; tag `lb-req-1.0` emitido al fusionar PR #9 | CI-801, CI-802, CI-803, CI-806, CI-808, RNF-014 | `evidencias/GC/EVI-GC-001_lb-req-1.0_2026-12-15.md` | Válida |
