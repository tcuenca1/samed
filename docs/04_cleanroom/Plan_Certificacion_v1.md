# Plan de certificación estadística Cleanroom — SAMed

ID: CI-401 (componente de certificación) · Versión: v1 · Fecha: 2026-12-15 · Responsable: Terry (Equipo de Certificación) · Estado: Propuesto · Datos sintéticos

Fuentes: `docs/01_sistema/Requisitos_v1.md` (`CI-102`), `docs/10_metricas/Catalogo_Metricas_v1.md` (`CI-901`, umbrales aprobados en `ACT-003`), `docs/07_configuracion/Convencion_IDs.md` (`CI-803`), `docs/05_especificacion/Especificacion_Formal_v1.md` (`CI-402`, `ESP-001..006`, `INV-001..006`), `docs/06_modelo_verificacion/Expediente_Verificacion_v1.md` (`CI-502`, `PRO-001..006`).

> **Regla de integridad:** este plan define el perfil de uso, la muestra estadística automatizada, el catálogo de casos (`TC-301..TC-312`) y los criterios cuantitativos de dictamen antes de la ejecución sobre el sistema construido. **Ningún resultado de prueba o métrica ha sido ejecutado todavía:** todos los casos nacen en estado `No ejecutado` y todas las mediciones permanecen en `"Sin dato"` hasta las líneas base `v1.0.0` y `v1.1.0`.

---

## 1. Alcance y separación de equipos Cleanroom

El enfoque Cleanroom de SAMed aplica al módulo crítico **`PN-05` (Administración de dosis)** implementado en `apps/api/src/administrations/` (operación central `POST /doses/{doseId}/administer`, consumida por web y móvil Android 11 / API 30). El resto del sistema sigue un ciclo iterativo tradicional de detección y corrección, lo que permite la comparación cuantitativa de densidad de defectos (`MET-009`).

- **Equipo de Especificación (Juan):** `ESP-001..006`, `INV-001..006` y cajas negra/estado/clara (`INC-CR-1..3`).
- **Equipo de Desarrollo (Germán):** construcción incremental de `administrations` sin depuración exploratoria ad hoc, alineada a las cajas claras.
- **Equipo de Verificación Formal (Neyls):** modelo Alloy 6 (`samed_admin_dosis.als`, `CI-501`) y verificación de propiedades `PRO-001..006` (`CI-502`).
- **Equipo de Certificación (Terry):** pruebas estadísticas independientes basadas en el perfil de uso operacional descrito en este documento, cálculo de métricas (`CI-704`) y emisión del dictamen de certificación (`CI-903`).

---

## 2. Perfil de uso operacional de `PN-05`

El perfil de uso modela la distribución esperada de invocaciones reales sobre `PN-05` por parte del rol **Enfermería** (canales web y app móvil Android 11 / API 30), combinando operación nominal (`CA-00`) y escenarios de rechazo, frontera y fallo (`CA-01` a `CA-06` + `RNF-015`). Las frecuencias aprobadas suman **exactamente 100 %**.

| Estrato | Criterio / Regla | Invariante / Propiedad | Escenario operacional en `PN-05` | Frecuencia aprobada | Ejecuciones (`N = 100`) | Incremento Cleanroom |
|---|---|---|---|---:|---:|---|
| `E-00` | `CA-00` (`RN-001..006`) | `INV-001..006` / `PRO-001..005` | **Caso feliz:** prescripción `Validada`, dosis `Dispensada`, sin alergia, dentro del máximo diario 24 h, QR del paciente correcto y auditoría atómica. | **70 %** | **70** | `INC-CR-1..3` |
| `E-01` | `CA-01` (`RN-001`) | `INV-001` / `PRO-001`, `PRO-006` | Prescripción no `Validada` (`Borrador`, `Prescrita`, `Rechazada`, `Suspendida`, `Cancelada`, `Completada`) o dosis no `Dispensada` (`Programada`, `Omitida`, `Cancelada`). | **5 %** | **5** | `INC-CR-1` |
| `E-02` | `CA-02` (`RN-002`) | `INV-002` / `PRO-002` | Paciente con alergia registrada al principio activo (incluyendo alergia registrada tras la validación de la prescripción). | **5 %** | **5** | `INC-CR-2` |
| `E-03` | `CA-03` (`RN-003`) | `INV-003` / `PRO-003` | Exceso de dosis máxima diaria acumulada en 24 h (incluye prueba de frontera exacta `acumulado + dosis == máximo`, que **sí** se permite, y superación inmediata bloqueada). | **5 %** | **5** | `INC-CR-2` |
| `E-04` | `CA-04` (`RN-004`) | `INV-004` / `PRO-004` | Dosis ya `Administrada` (reintento secuencial) o doble petición concurrente simultánea sobre la misma `ScheduledDose`. | **5 %** | **5** | `INC-CR-3` |
| `E-05` | `CA-05` (`RN-005`) | `INV-005` / `PRO-005` | QR de otro paciente, QR con formato inválido o intento de confirmación sin código QR escaneado. | **5 %** | **5** | `INC-CR-1` |
| `E-06` | `CA-06` (`RN-006`) + `RNF-015` | `INV-006` / `PRO-005` | Fallo inyectado al escribir en `audit_logs` (verificando rollback completo y dosis aún `Dispensada`) + escenario sin conexión desde móvil (`RNF-015`, botón bloqueado). | **5 %** | **5** | `INC-CR-3` |
| **Total** | **`CA-00` a `CA-06` + `RNF-015`** | **`INV-001..006` / `PRO-001..006`** | **Perfil de uso completo de `PN-05`** | **100 %** | **100** | **`INC-CR-1..3`** |

**Verificación aritmética del perfil:** `70 % (CA-00) + 6 × 5 % (CA-01..CA-06) = 70 % + 30 % = 100 %`.

---

## 3. Muestra estadística automatizada (`N = 100` ejecuciones)

### 3.1 Diseño del runner estadístico (Jest + Supertest)

La certificación estadística se ejecuta mediante una suite automatizada dedicada dentro de `CI-702` (por ejemplo `apps/api/test/cleanroom/pn05.statistical.spec.ts`) usando **Jest** y **Supertest** contra la instancia real de la API NestJS y PostgreSQL en Docker Compose (`CI-607`), sobre las versiones etiquetadas **`v1.0.0`** ("antes" de MFA) y **`v1.1.0`** ("después" de `RFC-001` MFA).

1. **Muestreo estratificado exacto (`N = 100`):** el runner construye una secuencia de `100` transacciones ponderadas exactamente según el perfil de uso de la §2: `70` ejecuciones de `CA-00` y `5` ejecuciones de cada uno de `CA-01`, `CA-02`, `CA-03`, `CA-04`, `CA-05` y `CA-06`.
2. **Orden pseudoaleatorio reproducible:** la secuencia de `100` ejecuciones se baraja con un generador determinístico controlado por semilla (`CLEANROOM_SEED`, valor por defecto registrado en el reporte) para evitar sesgos de orden de ejecución y garantizar repetibilidad exacta ante auditoría.
3. **Aislamiento de datos sintéticos:** cada ejecución opera sobre un conjunto sintético limpio (paciente, prescripción, dosis programada, lote y catálogo de máximos diarios sintéticos) o un `seed` aislado por identificador, verificando tanto la respuesta HTTP como el estado final en PostgreSQL (`scheduled_doses`, `dose_administrations`, `audit_logs`).
4. **Mecanismos específicos de inyección:**
   - En `CA-04` (concurrencia), el runner dispara pares de peticiones simultáneas mediante `Promise.all` sobre la misma `doseId` y valida que exactamente una registre la administración y la otra reciba rechazo (`409` / "dosis ya administrada") con auditoría.
   - En `CA-06` (atomicidad), se inyecta un fallo controlado en el adaptador/transacción de escritura de `audit_logs` y se comprueba el rollback total en BD (cero filas huérfanas en `dose_administrations` y dosis en estado `Dispensada`).
   - En `CA-06` (`RNF-015`), el cliente móvil (verificación integrada/E2E sin conectividad de red) confirma bloqueo del botón de confirmación y aviso de antigüedad de caché; en paralelo, la verificación de `GET /health` (`RF-037`) confirma `503` ante BD detenida y `200` tras recuperación.
5. **Compuerta de seguridad y sesión (`TC-312`):** adicionalmente a las `100` ejecuciones ponderadas de `PN-05`, el runner valida las precondiciones de acceso y control de sesión (`RF-030`, `RF-031`, `RF-035`, `RF-036`) como compuerta obligatoria antes de emitir dictamen favorable.

### 3.2 Registro reproducible de evidencias (`EVI-PRU-NNN` y `EVI-MET-NNN`)

Cada corrida oficial de certificación genera y archiva artefactos inmutables ligados al tag/commit exacto (`RNF-014`):

- **`EVI-PRU-NNN` (`evidencias/PRU/`):** reporte JSON/JUnit de Jest con el desglose de las `100` ejecuciones (`EJ-NNN`), semilla `CLEANROOM_SEED`, versión/tag (`v1.0.0` o `v1.1.0`), commit corto, fecha UTC, entorno (versiones de Node, PostgreSQL, Docker) y verificación de cero violaciones en `INV-001..006`.
  - Convención de nombre (`CI-803` §4): `EVI-PRU-NNN_certificacion-cleanroom-pn05_<tag>_AAAA-MM-DD.json` (y resumen legible `.md`/`.txt`).
- **`EVI-MET-NNN` (`evidencias/MET/`):** salida generada por `scripts/metricas/` (`CI-704`) consolidando tasa de éxito estadística, `MET-001`, `MET-005`, `MET-008` y la tabla comparativa `MET-009` (`cloc` sobre `apps/api/src/administrations/` vs. resto del sistema).
  - Convención de nombre: `EVI-MET-NNN_metricas-cleanroom_<tag>_AAAA-MM-DD.csv` (o `.json`).

---

## 4. Catálogo de casos estadísticos (`TC-301` a `TC-312`)

Todos los casos pertenecen al rango asignado a Terry (`TC-300..399` según `Convencion_IDs.md` §2) y se mantienen en estado **`No ejecutado`** hasta la construcción y despliegue de `v1.0.0`.

> Nota de trazabilidad: `RF-034` ya no está reservado: por `INC-001` define la administración de emergencia acotada (`Requisitos_v1.md` §2.2). No se asigna a ningún caso estadístico de este plan (que certifica el flujo estándar de `PN-05`); sus casos de prueba son **Sin dato** (los propone Juan en `TC-001..099`).

| ID | Estrato / Escenario | N en muestra (`N = 100`) | Descripción y condición de paso | Requisitos cubiertos | `ESP` / `INV` | `PRO` (Alloy) | Estado | Evidencia prevista |
|---|---|---:|---|---|---|---|---|---|
| `TC-301` | `E-00` (`CA-00`) | 70 | Administración válida de dosis `Dispensada` de prescripción `Validada`, sin alergia, dentro del máximo 24 h y QR coincidente. Pasa si responde `201`/`200`, dosis pasa a `Administrada` con usuario/hora y existe 1 registro en `audit_logs`. | `RF-014`, `RF-021` | `ESP-001..006`, `INV-001..006` | `PRO-001..005` | No ejecutado | `EVI-PRU-NNN` |
| `TC-302` | `E-01` (`CA-01`) | 3 | Intento de administrar dosis cuya prescripción no está `Validada` (`Prescrita`, `Rechazada`, `Suspendida`, `Cancelada`, `Completada`), incluyendo validación previa que respeta separación de funciones (`RF-032`). Pasa si rechaza (`409`/`422`), no altera la dosis y audita el intento. | `RF-014`, `RF-016`, `RF-032` | `ESP-001`, `INV-001` | `PRO-001`, `PRO-006` | No ejecutado | `EVI-PRU-NNN` |
| `TC-303` | `E-01` (`CA-01`) | 2 | Intento de administrar dosis en estado no `Dispensada` (`Programada`, `Omitida` o `Cancelada`) aunque la prescripción esté `Validada`. Pasa si rechaza, conserva estado original y audita el intento. | `RF-014`, `RF-013` | `ESP-001`, `INV-001` | `PRO-001` | No ejecutado | `EVI-PRU-NNN` |
| `TC-304` | `E-02` (`CA-02`) | 5 | Intento de administrar a paciente con alergia registrada al principio activo (incluyendo alergia añadida después de validar la prescripción). Pasa si bloquea, informa alergia, no crea administración y audita el intento. | `RF-014`, `RF-007` | `ESP-002`, `INV-002` | `PRO-002` | No ejecutado | `EVI-PRU-NNN` |
| `TC-305` | `E-03` (`CA-03`) | 3 | Intento de administrar cuando `acumulado_24h + dosis_actual > máximo_diario` (sumando todas las prescripciones del mismo principio activo bajo el tope vigente del catálogo `RF-033`). Pasa si bloquea, devuelve acumulado y máximo, y audita el intento. | `RF-014`, `RF-033` | `ESP-003`, `INV-003` | `PRO-003` | No ejecutado | `EVI-PRU-NNN` |
| `TC-306` | `E-03` (`CA-03` frontera) | 2 | Prueba de frontera exacta `acumulado_24h + dosis_actual == máximo_diario` (bajo el tope de `RF-033`): se **permite** la administración y se verifica que cualquier dosis adicional dentro de la ventana de 24 h queda bloqueada. | `RF-014`, `RF-033` | `ESP-003`, `INV-003` | `PRO-003` | No ejecutado | `EVI-PRU-NNN` |
| `TC-307` | `E-04` (`CA-04` secuencial) | 2 | Segundo intento secuencial sobre una dosis ya `Administrada`. Pasa si responde rechazo ("dosis ya administrada"), mantiene 1 única fila en `dose_administrations` y audita el intento. | `RF-014`, `RNF-003` | `ESP-004`, `INV-004` | `PRO-004` | No ejecutado | `EVI-PRU-NNN` |
| `TC-308` | `E-04` (`CA-04` concurrente) | 3 | Doble petición simultánea (`Promise.all`) sobre la misma `ScheduledDose` en estado `Dispensada`. Pasa si exactamente 1 petición triunfa, la segunda recibe rechazo ("dosis ya administrada"), existe 1 sola administración en BD y ambos eventos quedan auditados. | `RF-014`, `RNF-003`, `RNF-013` | `ESP-004`, `INV-004` | `PRO-004` | No ejecutado | `EVI-PRU-NNN` |
| `TC-309` | `E-05` (`CA-05`) | 5 | Verificación negativa de pulsera/QR: QR perteneciente a otro paciente, QR con formato inválido o payload sin QR. Pasa si rechaza (`400`/`422`), no modifica la dosis y registra el intento en auditoría. | `RF-014`, `RF-018` | `ESP-005`, `INV-005` | `PRO-005` | No ejecutado | `EVI-PRU-NNN` |
| `TC-310` | `E-06` (`CA-06` atomicidad) | 3 | Fallo inyectado al insertar en `audit_logs` durante una administración válida. Pasa si la transacción hace rollback completo (dosis sigue `Dispensada`, 0 filas nuevas en `dose_administrations`) y la API responde error controlado sin trazas ni secretos (`RF-019`). | `RF-014`, `RF-019`, `RF-020`, `RF-021` | `ESP-006`, `INV-006` | `PRO-005` | No ejecutado | `EVI-PRU-NNN`, `EVI-CNF-NNN` |
| `TC-311` | `E-06` (`CA-06` offline + salud) | 2 | Escenario sin conexión en app móvil (`RNF-015`): se muestra última lista con aviso de antigüedad y el botón de confirmar administración permanece bloqueado; en backend, `GET /health` (`RF-037`) responde `503` con BD caída y `200` al restaurar, sin fugar datos clínicos ni secretos. | `RF-014`, `RF-037`, `RNF-013`, `RNF-015` | `ESP-006`, `INV-006` | `PRO-005` | No ejecutado | `EVI-MOV-NNN`, `EVI-CNF-NNN` |
| `TC-312` | Compuerta de seguridad y sesión (`PN-05`) | Compuerta (fuera del 100 % nominal) | Verificación de controles de acceso sobre `PN-05`: rol no autorizado recibe `403` auditado (`RF-035`), token expirado `> 30 min` recibe `401` (`RF-036`), inactividad móvil `> 5 min` cierra sesión y devuelve `401` (`RF-031`), y 6.º fallo de login en 15 min responde `429`/`423` auditado (`RF-030`, `RF-035`). | `RF-003`, `RF-014`, `RF-030`, `RF-031`, `RF-035`, `RF-036` | `INV-006` | `PRO-005` | No ejecutado | `EVI-SEG-NNN`, `EVI-PRU-NNN` |

**Comprobación de la muestra estadística:** `TC-301 (70) + TC-302 (3) + TC-303 (2) + TC-304 (5) + TC-305 (3) + TC-306 (2) + TC-307 (2) + TC-308 (3) + TC-309 (5) + TC-310 (3) + TC-311 (2) = 100 ejecuciones (100 %)`. `TC-312` actúa como compuerta obligatoria de seguridad de sesión y autorización sin distorsionar los pesos operacionales de `PN-05`.

---

## 5. Criterio cuantitativo de certificación Cleanroom

Para otorgar dictamen **Certificado / Aprobado** al módulo crítico `PN-05` (`apps/api/src/administrations/`) en `v1.0.0` y mantener la certificación tras el cambio de emergencia `RFC-001` (MFA) en `v1.1.0`, deben cumplirse **simultáneamente** todas las condiciones siguientes, alineadas 1:1 con `Catalogo_Metricas_v1.md` (`CI-901`) y `ACT-003`:

| Criterio | Métrica / Referencia | Umbral obligatorio de certificación | Acción si no se cumple |
|---|---|---|---|
| **C1. Tasa de éxito estadística** | Muestra `N = 100` (`TC-301..TC-311`) + compuerta `TC-312` | **`100 %` pasan (`100/100`) y `0` fallos en invariantes `INV-001..006`** | Se rechaza la certificación; se abre `DEF-3xx`, se corrige en el incremento correspondiente y se re-ejecuta la muestra completa de `N = 100`. |
| **C2. Cero defectos críticos escapados** | `MET-008` (`ACT-003`) | **`0` defectos críticos escapados a `v1.0.0`** | Se revisa la auditoría de línea base, se registra `ERR`/`LEC` en `CI-811` y se bloquea el cierre hasta corregir y re-certificar. |
| **C3. Disponibilidad de `PN-05`** | `MET-001` (`RNF-201`, `ACT-003`) | **`>= 98.0 %`** en ventana controlada de `60 min` (`<= 72 s` de indisponibilidad acumulada) | No se aprueba la línea base (`v1.0.0` ni `v1.1.0`); se optimiza recuperación (`MTTR <= 60 s`, `MET-003`). |
| **C4. Latencia bajo carga** | `MET-005` (`RNF-204`, `ACT-003`) | **`p95 <= 500 ms`** (`p99 <= 1000 ms`, tasa de error `< 1 %` con `20 VUs`, `2 min`) | En `v1.1.0`, `RFC-001` debe analizar optimización o mitigación antes de cerrar la línea base. |
| **C5. Comparación Cleanroom vs. resto** | `MET-009` (`ACT-002`, `ACT-003`) | **Métrica comparativa sin umbral fijo (`DEF/KLOC` con `cloc`)**; obligatoria como evidencia cuantitativa en `v1.0.0` | Si falta el conteo `cloc` o el etiquetado de issues `defecto` por módulo, el expediente de certificación queda incompleto. |
| **C6. Trazabilidad y regresión** | `MET-006`, `MET-010`, `MET-011` (`ACT-003`) | **`MET-006 = 100 %`** requisitos críticos demostrados; **`MET-011 = 100 %`** controles de riesgos altos verificados; **`MET-010 = 100 %`** regresión en `v1.1.0` | Cualquier requisito crítico o control alto sin evidencia válida impide el dictamen favorable. |

### 5.1 Procedimiento de medición de `MET-009` (`DEF/KLOC` con `cloc`)

Para garantizar objetividad al comparar el módulo Cleanroom frente al resto del sistema en `v1.0.0`:

- **Fórmula:**
  $$\text{Densidad}_{\text{Cleanroom}} = \frac{\text{DEF}_{\text{administrations}}}{\text{KLOC}_{\text{administrations}}} \qquad \text{vs.} \qquad \text{Densidad}_{\text{resto}} = \frac{\text{DEF}_{\text{resto}}}{\text{KLOC}_{\text{resto}}}$$
- **Alcance de `cloc`:** se contabilizan únicamente líneas de código fuente productivo (excluyendo `node_modules/`, `dist/`, archivos de pruebas `*.spec.ts`/`*.test.ts`, migraciones autogeneradas y documentación), separando `apps/api/src/administrations/` del resto de `apps/` y `packages/`.
- **Fuente de defectos:** issues de GitHub con etiqueta `defecto` (`DEF-NNN`) clasificados por módulo de origen y versión de detección.
- **Evidencia:** salida cruda de `cloc` y cálculo ejecutado por `scripts/metricas/` (`CI-704`) registrados en `EVI-MET-NNN`.

---

## 6. Tabla de resultados de certificación

Todos los valores permanecen en **`"Sin dato"`** hasta ejecutar el runner estadístico, las pruebas de carga/disponibilidad y el conteo `cloc` sobre las versiones reales `v1.0.0` y `v1.1.0`.

| Indicador / Criterio | Umbral / Regla | Resultado `v1.0.0` | Resultado `v1.1.0` | Variación | Dictamen parcial | Evidencia |
|---|---|---|---|---|---|---|
| Muestra estadística `PN-05` (`N = 100`, `TC-301..TC-311`) | `100/100` pasan (`0` fallos `INV-001..006`) | Sin dato | Sin dato | Sin dato | Sin dato | Sin dato |
| Compuerta de seguridad y sesión (`TC-312`) | `Pasa` (`100 %` controles verificados) | Sin dato | Sin dato | Sin dato | Sin dato | Sin dato |
| `MET-008` — Defectos críticos escapados a `v1.0.0` | `0` defectos críticos | Sin dato | Sin dato | Sin dato | Sin dato | Sin dato |
| `MET-001` — Disponibilidad de `PN-05` (`60 min`) | `>= 98.0 %` (`<= 72 s` caída) | Sin dato | Sin dato | Sin dato | Sin dato | Sin dato |
| `MET-005` — Latencia `p95` de `POST /doses/{doseId}/administer` | `p95 <= 500 ms` (`p99 <= 1000 ms`, error `< 1 %`) | Sin dato | Sin dato | Sin dato | Sin dato | Sin dato |
| `MET-009` — Densidad `DEF/KLOC` módulo Cleanroom (`administrations`) | Comparativa (`cloc`) | Sin dato | Sin dato | Sin dato | Sin dato | Sin dato |
| `MET-009` — Densidad `DEF/KLOC` resto del sistema | Comparativa (`cloc`) | Sin dato | Sin dato | Sin dato | Sin dato | Sin dato |
| **Dictamen global de certificación Cleanroom (`PN-05`)** | **Cumplimiento simultáneo C1–C6** | **Sin dato** | **Sin dato** | **Sin dato** | **Pendiente** | **Sin dato** |

---

## 7. Pendientes y elementos no verificados en esta versión

- **Código e infraestructura en construcción:** al emitirse `v1` de este plan (`2026-12-15`), `apps/api/src/administrations/`, `scripts/metricas/` (`CI-704`) y la suite estadística `CI-702` aún están planificados; por ello no se ha ejecutado ninguna corrida de Jest/Supertest ni conteo `cloc`.
- **Documentos hermanos de Etapa 3 en paralelo:** `docs/05_especificacion/Especificacion_Formal_v1.md` (`CI-402`) y `docs/06_modelo_verificacion/Expediente_Verificacion_v1.md` (`CI-502`) aún no existían en el árbol local al redactar este plan; la trazabilidad a `ESP-001..006`, `INV-001..006` y `PRO-001..006` se alineó con las definiciones aprobadas en `Requisitos_v1.md` y las fichas de Etapa 3, y deberá auditarse durante el cierre de `lb-esp-1.0`.
- **Valores marcados "propuesto" en `Requisitos_v1.md`:** los parámetros temporales de `RF-030` (5 intentos / 15 min), `RF-031` (5 min móvil) y `RF-036` (30 min sesión), así como los máximos diarios del catálogo sintético, deberán ratificarse antes de congelar los fixtures de `TC-305`, `TC-306` y `TC-312`.
