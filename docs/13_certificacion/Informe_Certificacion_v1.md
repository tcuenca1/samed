# Informe Técnico Final de Certificación y Dictamen — SAMed (E15)

- **ID:** `CI-903` · **Versión:** v1 · **Fecha:** 2026-12-16 · **Dueño:** Terry Cuenca (`@tcuenca1`)
- **Sistema evaluado:** SAMed (Sistema de Administración Segura de Medicamentos, datos 100 % sintéticos)
- **Línea base certificada:** **`v1.1.0` (LB-2)** en `github.com/tcuenca1/samed` (`main` + `develop` sincronizados)
- **Auditoría automática de respaldo:** `evidencias/MET/EVI-MET-001_validacion-expediente_v1.1.0_2026-12-16.md` (`0` huecos críticos bloqueantes en `78` requisitos / `49` críticos)

---

## 1. Dictamen Técnico Oficial

> **VEREDICTO:** **`APROBADO CON OBSERVACIONES / CONDICIONES DE LABORATORIO`**

El sistema **SAMed `v1.1.0` (LB-2)** demuestra con evidencia verificable, trazable y reproducible el cumplimiento del **100 % de los requisitos críticos funcionales, de seguridad, de formalización, de modelado Alloy 6, de certificación Cleanroom, de gestión de configuración, de carga/disponibilidad observada y de evolución controlada ante incidente contradictorio (`INC-001`) y cambio de emergencia (`RFC-001` MFA)**.

No obstante, en estricto apego al principio de ingeniería *«lo que no tenga evidencia, no existe»* (Enunciado §12–§13), el dictamen **no declara aptitud directa para entorno hospitalario productivo** mientras no se cumplan las **3 condiciones de laboratorio** declaradas en la Sección 4 (corrida prolongada `>= 61 min` para `MET-002/004`, gestión productiva de secretos/enrolamiento MFA individual y revisión de conformidad final del dueño de requisitos/Web).

---

## 2. Resumen de líneas base e historial verificable

| Línea base | Tag Git | Contenido congelado | Acta CCB | Estado |
|---|---|---|---|---|
| **LB-REQ** | `lb-req-1.0` | Requisitos (`RF`/`RNF`/`RN`), arquitectura, ER, OpenAPI v1, Plan GC, catálogo de métricas | `ACT-002` | Aprobada |
| **LB-ESP** | `lb-esp-1.0` | Especificación formal v1 (`ESP-001..006`), modelo Alloy 6 v1 (`6/6 UNSAT`), plan Cleanroom | `ACT-004` | Aprobada |
| **LB-ESP v1.1** | `lb-esp-1.1` | Resolución formal de requisito contradictorio `INC-001` (`RF-034`), Alloy 6 v2 (`contraejemplo + 7/7 UNSAT`) | `ACT-005` | Aprobada |
| **LB-1** | `v1.0.0` | Sistema completo (API, BD, Web, Móvil Android API 37), `N=100` Cleanroom, carga `k6`, métricas "antes" | `ACT-006` | Aprobada |
| **LB-2** | `v1.1.0` | Cambio de emergencia `RFC-001` (MFA TOTP *step-up* en 5 ops críticas), Alloy v3 (`8/8 UNSAT`), regresión `80/80`, `k6` y métricas "después", captura Android `EVI-ENT-004` | `ACT-007`, `ACT-008` | Aprobada |

---

## 3. Evidencias verificadas por disciplina (`19/19` físicas en disco)

1. **Seguridad (Fase 1):** `18/18` riesgos altos (`RSK-001..018`) mitigados por `CTL-001..018` (`MET-011 = 0` abiertos), verificados por `EVI-SEG-001` (`12/12`), `EVI-SEG-002` (`TC-215..224`, `8/8` + smoke HTTP real) y `gitleaks` (`0` secretos en CI).
2. **Confiabilidad y Rendimiento (Fase 2):** `TC-101..108` en verde; `EVI-CAR-001` (`v1.0.0`: `p95 = 23.62 ms`, `0 %` errores) y `EVI-CAR-002` (`v1.1.0`: `p95 = 29.30 ms`, `0 %` errores en `7,444` reqs); disponibilidad `/health` `100.0 %` (`20/20`) antes y después de MFA.
3. **Cleanroom (Fase 3):** Módulo crítico `apps/api/src/administrations/cleanroom/` (`401` LOC) desarrollado por incrementos `inc-1..inc-3`, certificado con `N = 100` (`100/100`, `0` fallos críticos, `EVI-PRU-301`) y **0 líneas alteradas** tras `RFC-001` (`0.0 DEF/KLOC` vs `0.20 DEF/KLOC` resto).
4. **Formalización y Modelado (Fases 4–5):** `Especificacion_Formal_v1..v3.md` alineada 1:1 con `samed_admin_dosis.als` → `v2` → `v3`. Alloy 6.2.0 demostró formalmente la contradicción de `INC-001` (`EVI-MOD-002`) y la consistencia con `INV-008` / `PRO-008` tras `RFC-001` (`8/8 UNSAT`, `exp5 UNSAT`, `exp6 SAT`, `EVI-MOD-003`).
5. **Gestión de Configuración y Cambios (Fases 6–8):** Ramas protegidas (`EVI-GC-001`), conflicto controlado real (`EVI-GC-002`), cadena completa `RFC-001` (`ACT-007`, `ACT-008`, `Diff_v1.0.0_v1.1.0.md`) y corrección auditable de colisión de ID `RF-037`/`RF-038` (`ERR-008`).
6. **Clientes Web y Móvil Android:** Web `37/37` Vitest + build + verificación E2E en vivo contra API `v1.1.0` + PostgreSQL 16 en **2 navegadores actuales** (Google Chrome `1366×768` `EVI-ENT-005`/`EVI-ENT-006` con modal MFA, y Microsoft Edge `360×800` `EVI-ENT-007` sin desborde); Móvil Android API 37 verificado en vivo en emulador (`EVI-ENT-002` Login/`PN-06`, `EVI-ENT-003` bloqueo offline `RNF-015`, `EVI-ENT-004` panel *step-up* MFA `RFC-001`).
7. **Matriz Maestra y Auditoría Automática (Fases 9–10):** `Matriz_Maestra_v1.xlsx` (`78` requisitos, `49` críticos) auditada por `scripts/validar_expediente.py` en CI (`EVI-MET-001`: `0` huecos bloqueantes).

---

## 4. Limitaciones, incumplimientos parciales y riesgos residuales (sin maquillar)

| Tipo | Elemento | Detalle objetivo | Acción requerida antes de producción clínica |
|---|---|---|---|
| **Limitación de medición** | `MET-002` (MTTF) y `MET-004` (MTBF) en `RNF-005` / `RNF-203` | La ventana de sondeo real en laboratorio fue de `20 s` (`20/20` OK, `0` fallos → `0.33 min` censurado a la derecha), inferior al umbral nominal de `60/61 min` | Ejecutar `python scripts/carga/probe_health.py --count 732 --interval 5` (`61 min` continuos) en entorno de preproducción |
| **Limitación de prueba Web** | `RNF-007` (usabilidad) | Verificados formularios, compatibilidad en 2 navegadores (Chrome + Edge, `EVI-ENT-005..007`) y responsive (`37/37` Vitest), pero sin sesión cronometrada con `5` participantes reales (`<= 2 min`) | Ejecutar sesión de usabilidad con `5` participantes antes de producción |
| **Riesgo residual de seguridad** | Ventana *step-up* MFA (`15 min`) | Un terminal clínico desbloqueado con *step-up* reciente conserva permiso crítico durante el remanente de 15 min | Mantener cierre por inactividad de `5 min` en móvil (`RNF-111`), política de bloqueo de pantalla en sala y `POST /auth/logout` al cambiar de turno |
| **Limitación de datos / entorno** | Datos sintéticos y secretos de semilla | Todos los pacientes, alergias, credenciales y secretos TOTP de semilla son 100 % sintéticos para pruebas reproducibles | Deshabilitar semilla determinista en producción y exigir enrolamiento individual (`POST /auth/mfa/enroll` + `/confirm`) con KMS/Vault |
| **Conformidad del equipo (H8)** | Revisión de los 4 integrantes | **Cerrada al 100 %:** Neyls (`PR #49`), Germán (`PR #50`), Juan (`PR #51` — `Revision_Filas_Juan_H8.md`, observaciones incorporadas) y Terry (`PR #48` y cierre H8) | Sin pendientes de gobernanza para iniciar Etapa 9 |
