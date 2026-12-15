# Registro de evidencias — SAMed

ID: CI-812 · Versión: v1 · Fecha: 2026-12-15 · Dueño: Terry · Estado: En revisión

Regla de calidad (`docs/00_proyecto/Plan_Evidencias.md` y `docs/07_configuracion/Convencion_IDs.md` §6): toda evidencia debe ligarse a la versión evaluada (tag o commit corto), indicar ambiente, fecha, pasos para repetir, esperado vs. obtenido e IDs respaldados. Sin evidencia válida no hay veredicto ("Sin evidencia").

| ID | Tipo | Descripción | Versión | Ambiente | Fecha | Cómo repetir | Esperado | Obtenido | IDs que respalda | Archivo | Estado |
|---|---|---|---|---|---|---|---|---|---|---|---|
| EVI-GC-001 | GC | Cierre de línea base `lb-req-1.0` y protección de ramas (`main`, `develop`), historial de PR y `CODEOWNERS` | `lb-req-1.0` (pendiente) | GitHub (`tcuenca1/samed`) | 2026-12-15 | Verificar tag `lb-req-1.0`, reglas de protección de ramas en Settings → Branches, historial de PRs fusionados y `.github/CODEOWNERS` | Tag `lb-req-1.0` creado, ramas `main` y `develop` protegidas con revisión obligatoria y CI activo | Pendiente de ejecución | CI-801, CI-802, CI-803, CI-806, CI-808, RNF-014 | Pendiente | Pendiente |
