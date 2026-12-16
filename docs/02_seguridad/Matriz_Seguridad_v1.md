# Matriz de seguridad, análisis de riesgos y controles — SAMed

ID: `CI-203` · Versión: v1 · Fecha: 2026-12-15 · Responsable: Neyls · Estado: Propuesto · Datos sintéticos

Fuentes: `docs/02_seguridad/Activos_v0.md` (`CI-202`), `docs/02_seguridad/RNF_Seguridad_v1.md` (`CI-201`), `docs/01_sistema/Requisitos_v1.md`, `docs/01_sistema/Procesos_v1.md`, `docs/01_sistema/Arquitectura_v1.md` (`CI-104`), `docs/07_configuracion/Convencion_IDs.md` (v2).

> **Principio de evidencia:** ningún caso de prueba (`TC-201` a `TC-214`) ni control ha sido ejecutado aún contra código productivo. Toda evidencia de ejecución figura como `Sin dato` con su identificador previsto (`EVI-SEG-NNN`) hasta la verificación sobre la versión `v1.0.0`.

---

## 1. Metodología, escalas de valoración y criterio `MET-011`

El análisis de riesgos de SAMed sigue la cadena obligatoria **Activo (`AS`) → Amenaza (`AM`) → Vulnerabilidad (`VU`) → Riesgo (`RSK`) → Control (`CTL`) → Evidencia (`EVI`)** sobre los 13 activos clasificados en `Activos_v0.md` (`AS-001` a `AS-013`). Todos los identificadores de este documento pertenecen a los rangos asignados a Seguridad (`RSK-001..099`, `AM-001+`, `VU-001+`, `CTL-001+`, `TC-200..299`).

### 1.1 Escala de Probabilidad (`P`)

| Valor | Nivel | Criterio operativo en el contexto de SAMed |
|---|---|---|
| `1` | Muy baja | Requiere condiciones excepcionales o acceso físico/privilegiado simultáneo; ocurrencia improbable en operación normal. |
| `2` | Baja | Puede ocurrir de forma esporádica ante errores poco frecuentes o intentos dirigidos con barreras previas. |
| `3` | Media | Ocurrencia plausible en operación hospitalaria habitual (errores humanos en sala, cambios de estado concurrentes o intentos de acceso indebido). |
| `4` | Alta | Muy probable en operación diaria sin control técnico (doble pulsación/reintentos en `PN-05`, dispositivos compartidos, pruebas de fuerza bruta, caídas de red o servicio externo). |
| `5` | Muy alta | Ocurrencia casi segura en ausencia de controles (exposición directa o fallo sistémico recurrente). |

### 1.2 Escala de Impacto (`I`)

| Valor | Nivel | Criterio clínico, legal y técnico en SAMed |
|---|---|---|
| `1` | Insignificante | Molestia operativa menor sin afectación a datos clínicos, integridad ni disponibilidad. |
| `2` | Menor | Degradación localizada o error recuperable sin exposición de datos sensibles ni impacto en la atención. |
| `3` | Moderado | Interrupción parcial de flujos secundarios o pérdida temporal de visibilidad sin comprometer `PN-05`. |
| `4` | Grave | Violación de confidencialidad clínica (`RNF-002`), compromiso de credenciales, alteración de inventario/catálogo o interrupción severa de `PN-03`/`PN-04`/`PN-05`. |
| `5` | Catastrófico | Daño potencial directo a la seguridad del paciente (dosis a paciente equivocado, doble dosis, alergia ignorada, sobredosis, administración sin validación), compromiso total de privilegios/secretos o pérdida de integridad de auditoría (`RN-006`). |

### 1.3 Nivel de Riesgo (`P × I`) y clasificación de prioridad

El nivel de riesgo inherente se calcula como **`Nivel = P × I`** (rango `1` a `25`):

| Rango `P × I` | Prioridad | Acción obligatoria |
|---|---|---|
| `20 – 25` | **Crítica** | Bloqueante para liberación: exige control preventivo automatizado en servidor/BD y prueba automatizada obligatoria antes de cierre de versión. |
| `12 – 19` | **Alta** | Obligatorio mitigar en la línea base `v1.0.0` con al menos un control implementado y verificado mediante `TC-2xx`. |
| `6 – 11` | **Media** | Mitigar mediante controles estándar de ingeniería y verificar según capacidad del incremento. |
| `1 – 5` | **Baja** | Monitorear o aceptar de forma documentada si el costo supera el beneficio. |

### 1.4 Criterio explícito de «riesgo alto» para `MET-011`

Para el cálculo oficial de la métrica **`MET-011`** (*porcentaje de riesgos altos cubiertos por controles verificados*) y el cumplimiento de **`RNF-001`**:

> **Definición formal de Riesgo Alto (`MET-011`):** se clasifica como **riesgo alto** todo riesgo `RSK-NNN` que cumpla al menos una de las siguientes condiciones:
> 1. **Nivel de riesgo `P × I ≥ 12`** (Prioridad **Alta** o **Crítica**), **o**
> 2. **Impacto clínico `I = 5`** (catastrófico para la seguridad del paciente o la integridad total del sistema), con independencia de que su probabilidad sea baja (`P × I < 12`).

Bajo este criterio, los **15 riesgos** identificados en esta matriz (`RSK-001` a `RSK-015`) califican como **riesgos altos para `MET-011`** (3 de prioridad Crítica y 12 de prioridad Alta). Ninguno cuenta aún con evidencia de verificación ejecutada (`0 / 15` verificados en la etapa documental actual; estado inicial: `Sin dato`).

---

## 2. Matriz Activo → Amenaza → Vulnerabilidad → Riesgo → Control → Evidencia

| ID Riesgo | Activo(s) | Amenaza (`AM`) | Vulnerabilidad (`VU`) | P | I | Nivel (`P×I`) | Prioridad | Riesgo Alto (`MET-011`) | Control(es) (`CTL`) | Requisitos / Reglas respaldo | Etapa(s) de aplicación | Prueba prevista (Estado) | Evidencia |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `RSK-001` | `AS-001`, `AS-002`, `AS-011` | `AM-001`: Error humano en sala o sustitución/falsificación del identificador del paciente durante `PN-05`. | `VU-001`: Confirmación de dosis sin validación obligatoria en servidor del código QR de pulsera contra el paciente asignado. | 3 | 5 | 15 | Alta | Sí (`≥12`, `I=5`) | `CTL-001`: Exigir escaneo de QR y re-validar en servidor (`qrCode === dose.patient.qrCode`) dentro de la transacción de `PN-05`, bloqueando y auditando toda discrepancia o ausencia de QR. | `RF-014`, `RN-005`, `RNF-109` | Diseño, Implementación, Pruebas | `TC-209` (`CA-05`) · `No ejecutado` | Sin dato (prevista: `EVI-SEG-001` en `v1.0.0`) |
| `RSK-002` | `AS-001`, `AS-009`, `AS-010` | `AM-002`: Doble administración de una misma dosis por doble pulsación, reintento de red o peticiones concurrentes desde dos terminales. | `VU-002`: Ausencia de bloqueo pesimista transaccional y de restricción física de unicidad por dosis administrada en PostgreSQL. | 4 | 5 | 20 | Crítica | Sí (`≥12`, `I=5`) | `CTL-002`: Ejecutar `PN-05` en transacción ACID con bloqueo de fila (`SELECT ... FOR UPDATE` en `scheduled_doses`) y restricción `UNIQUE(scheduled_dose_id)`, rechazando duplicados con `409 Conflict` auditado. | `RF-014`, `RF-020`, `RN-004`, `RNF-003`, `RNF-109` | Diseño, Implementación, Pruebas | `TC-209` (`CA-04`) · `No ejecutado` | Sin dato (prevista: `EVI-SEG-002` en `v1.0.0`) |
| `RSK-003` | `AS-002`, `AS-001`, `AS-003` | `AM-003`: Administración de un principio activo al que el paciente es alérgico (incluyendo alergias registradas tras `PN-03`). | `VU-003`: Comprobación de alergias limitada a la interfaz o solo al momento de validación, sin re-evaluación obligatoria en servidor al confirmar `PN-05`. | 3 | 5 | 15 | Alta | Sí (`≥12`, `I=5`) | `CTL-003`: Verificar en servidor la coincidencia exacta de principio activo contra alergias activas tanto en `PN-03` como dentro de la transacción de `PN-05`, bloqueando la operación y registrando el intento en `audit_logs`. | `RF-007`, `RF-010`, `RF-014`, `RN-002`, `RNF-109` | Requisitos, Diseño, Implementación, Pruebas | `TC-209` (`CA-02`) · `No ejecutado` | Sin dato (prevista: `EVI-SEG-003` en `v1.0.0`) |
| `RSK-004` | `AS-001`, `AS-006`, `AS-003` | `AM-004`: Sobredosis diaria por acumulación de múltiples prescripciones o administraciones del mismo principio activo en 24 h. | `VU-004`: Cálculo aislado por prescripción en lugar de suma agregada por paciente y principio activo en ventana móvil de 24 h. | 3 | 5 | 15 | Alta | Sí (`≥12`, `I=5`) | `CTL-004`: Calcular en servidor el acumulado administrado de las últimas 24 h por `(patient_id, active_ingredient)` más la dosis actual frente al máximo de `AS-006` en `PN-03` y `PN-05`, bloqueando y auditando si se supera. | `RF-010`, `RF-014`, `RN-003`, `RNF-109` | Diseño, Implementación, Pruebas | `TC-209` (`CA-03`) · `No ejecutado` | Sin dato (prevista: `EVI-SEG-004` en `v1.0.0`) |
| `RSK-005` | `AS-003`, `AS-001` | `AM-005`: Intento de administrar una prescripción `Borrador`, `Prescrita`, `Rechazada`, `Suspendida`, `Cancelada` o dosis sin dispensar, o auto-validación por el prescriptor. | `VU-005`: Máquina de estados no impuesta en el servidor o falta de separación de funciones (`prescribedById !== validatedById`) en `PN-03`. | 3 | 5 | 15 | Alta | Sí (`≥12`, `I=5`) | `CTL-005`: Imponer máquina de estados estricta en servidor (solo prescripción `Validada` + dosis `Dispensada` en `PN-05`), cancelar dosis pendientes en transacción al suspender (`RF-016`) y bloquear auto-validación en `PN-03`. | `RF-009`, `RF-013`, `RF-014`, `RF-016`, `RN-001`, `RNF-109` | Diseño, Implementación, Pruebas | `TC-209` (`CA-01`), `TC-214` · `No ejecutado` | Sin dato (prevista: `EVI-SEG-005` en `v1.0.0`) |
| `RSK-006` | `AS-009`, `AS-003`, `AS-001` | `AM-006`: Escalamiento horizontal o vertical de privilegios mediante invocación directa a endpoints de API con un rol no autorizado. | `VU-006`: Control de acceso apoyado solo en ocultamiento de UI o endpoints sin validación RBAC centralizada en el servidor. | 4 | 5 | 20 | Crítica | Sí (`≥12`, `I=5`) | `CTL-006`: Aplicar `JwtAuthGuard` y `RolesGuard` (`@Roles(...)`) en el 100 % de los endpoints protegidos, devolviendo HTTP `403 Forbidden` sin mutar BD y auditando cada rechazo. | `RF-003`, `RNF-001`, `RNF-101`, `RNF-107` | Diseño, Implementación, Pruebas | `TC-201`, `TC-214` · `No ejecutado` | Sin dato (prevista: `EVI-SEG-006` en `v1.0.0`) |
| `RSK-007` | `AS-002`, `AS-003`, `AS-009` | `AM-007`: Fuga de historia clínica, alergias o detalle terapéutico al rol `Administrador` mediante navegación o consulta directa a la API. | `VU-007`: Endpoints de pacientes que sobre-exponen relaciones clínicas o carecen de restricción de rol para datos clínicos detallados. | 3 | 4 | 12 | Alta | Sí (`≥12`) | `CTL-007`: Bloquear con `403 Forbidden` todo acceso de `Administrador` a endpoints de historia clínica, alergias y detalle terapéutico, y proyectar DTOs de admisión (`PN-01`) sin campos clínicos. | `RF-003`, `RF-006`, `RF-007`, `RNF-002`, `RNF-108` | Requisitos, Diseño, Implementación, Pruebas | `TC-208` · `No ejecutado` | Sin dato (prevista: `EVI-SEG-007` en `v1.0.0`) |
| `RSK-008` | `AS-009`, `AS-010`, `AS-003` | `AM-008`: Inyección SQL/NoSQL, *mass assignment* o manipulación de entradas (dosis ≤ 0, IDs forjados, fechas inválidas) directo a la API. | `VU-008`: Falta de validación estricta en servidor, aceptación de propiedades no declaradas o construcción insegura de consultas. | 4 | 4 | 16 | Alta | Sí (`≥12`) | `CTL-008`: Validar el 100 % de entradas con esquemas tipados (`Zod` / `ValidationPipe` con `whitelist` y `forbidNonWhitelisted`) devolviendo `400`, usar exclusivamente consultas parametrizadas (Prisma) y respuestas de error sanitizadas con `errorId`. | `RF-018`, `RF-019`, `RNF-105`, `RNF-106` | Implementación, Pruebas | `TC-205`, `TC-206` · `No ejecutado` | Sin dato (prevista: `EVI-SEG-008` en `v1.0.0`) |
| `RSK-009` | `AS-004`, `AS-009`, `AS-010` | `AM-009`: Ataque de fuerza bruta o relleno de credenciales en `/auth/login`, enumeración de usuarios o robo de contraseñas almacenadas. | `VU-009`: Ausencia de límite de intentos fallidos, respuestas diferenciadas de error de login o almacenamiento de contraseñas sin hash robusto. | 4 | 4 | 16 | Alta | Sí (`≥12`) | `CTL-009`: Aplicar bloqueo temporal tras 5 intentos fallidos en 15 min (`429`/`423`) con mensaje homogéneo y registro en auditoría; almacenar contraseñas exclusivamente como hash `bcrypt` (costo ≥ 10) o `Argon2id`, nunca en texto plano ni logs. | `RF-001`, `RF-004`, `RNF-102`, `RNF-104`, `RNF-107` | Diseño, Implementación, Pruebas | `TC-202`, `TC-204` · `No ejecutado` | Sin dato (prevista: `EVI-SEG-009` en `v1.0.0`) |
| `RSK-010` | `AS-005`, `AS-011`, `AS-001` | `AM-010`: Secuestro, reutilización o suplantación de sesión en dispositivo compartido de enfermería tras cambio de turno, logout o desactivación de usuario. | `VU-010`: Tokens JWT sin revocación efectiva en servidor, vigencia prolongada, almacenamiento inseguro (`AsyncStorage`/logs) o ausencia de cierre por inactividad en móvil. | 4 | 5 | 20 | Crítica | Sí (`≥12`, `I=5`) | `CTL-010`: Expiración JWT ≤ 30 min con revocación inmediata en BD al cerrar sesión o desactivar usuario (`401` en ≤ 1 s); en Android guardar token solo en `expo-secure-store`, 0 tokens/datos clínicos en `logcat` y cierre automático tras 5 min de inactividad. | `RF-002`, `RF-005`, `RNF-103`, `RNF-111` | Diseño, Implementación, Pruebas | `TC-203`, `TC-211` · `No ejecutado` | Sin dato (prevista: `EVI-SEG-010` en `v1.0.0`) |
| `RSK-011` | `AS-008`, `AS-010`, `AS-001` | `AM-011`: Alteración o borrado de registros de auditoría para encubrir errores clínicos/intrusiones, o ejecución de `PN-05` sin rastro auditable. | `VU-011`: Existencia de endpoints o privilegios `UPDATE`/`DELETE` sobre `audit_logs`, o registro de auditoría ejecutado fuera de la transacción de `PN-05`. | 3 | 5 | 15 | Alta | Sí (`≥12`, `I=5`) | `CTL-011`: Mantener `audit_logs` en modo estrictamente solo-inserción (*append-only*) sin rutas ni permisos de modificación/borrado (incluso para Administrador/Auditor) y ligar su escritura atómicamente a la transacción de `PN-05` con rollback total ante fallo. | `RF-020`, `RF-021`, `RF-022`, `RN-006`, `RNF-107`, `RNF-109` | Diseño, Implementación, Pruebas | `TC-207`, `TC-209` (`CA-06`) · `No ejecutado` | Sin dato (prevista: `EVI-SEG-011` en `v1.0.0`) |
| `RSK-012` | `AS-006`, `AS-007`, `AS-010` | `AM-012`: Manipulación no autorizada del catálogo de medicamentos/dosis máximas o dispensación de lotes caducados o sin stock real (`PN-04`). | `VU-012`: Permisos laxos sobre catálogo/inventario, omisión de verificación de fecha de caducidad en servidor o descuento de stock sin restricción atómica. | 3 | 4 | 12 | Alta | Sí (`≥12`) | `CTL-012`: Restringir gestión de lotes y catálogo por RBAC (Farmacéutico), auditar toda modificación, rechazar en servidor lotes caducados y ejecutar dispensación atómica con restricción `CHECK (quantity_available >= 0)` en PostgreSQL. | `RF-012`, `RF-013`, `RF-018`, `RF-020`, `RF-021`, `RNF-003`, `RNF-101`, `RNF-105` | Diseño, Implementación, Pruebas | `TC-213`, `TC-201` · `No ejecutado` | Sin dato (prevista: `EVI-SEG-012` en `v1.0.0`) |
| `RSK-013` | `AS-012`, `AS-003`, `AS-008`, `AS-009` | `AM-013`: Caída, bloqueo por latencia o respuesta malformada/manipulada del servicio externo de interacciones durante `PN-03`. | `VU-013`: Cliente HTTP sin timeout acotado, sin validación de esquema de la respuesta externa o continuación silenciosa sin confirmar revisión manual. | 4 | 4 | 16 | Alta | Sí (`≥12`) | `CTL-013`: Aplicar timeout ≤ 3 s en `interactions-client`, validar estrictamente el JSON recibido y degradar de forma segura mostrando «interacciones no verificadas» y exigiendo confirmación manual explícita del Farmacéutico registrada en `audit_logs`. | `RF-028`, `RF-029`, `RF-021`, `RNF-112` | Diseño, Implementación, Pruebas | `TC-212` · `No ejecutado` | Sin dato (prevista: `EVI-SEG-013` en `v1.0.0`) |
| `RSK-014` | `AS-013`, `AS-004`, `AS-005`, `AS-010` | `AM-014`: Filtración de secretos (`JWT_SECRET`, credenciales PostgreSQL, `.env`) en el repositorio Git, Pull Requests, respuestas HTTP o logs del servidor. | `VU-014`: Falta de escaneo automatizado de secretos en CI, archivos `.env` no ignorados o manejo de excepciones que expone trazas/variables internas. | 3 | 5 | 15 | Alta | Sí (`≥12`, `I=5`) | `CTL-014`: Excluir `.env` vía `.gitignore` manteniendo solo `.env.example` ficticio, ejecutar escaneo obligatorio con `gitleaks` en CI y en local, y sanitizar el 100 % de errores HTTP y logs con `AllExceptionsFilter` (`errorId`). | `RF-019`, `RNF-106`, `RNF-110` | Implementación, Pruebas, Despliegue, Mantenimiento | `TC-206`, `TC-210` · `No ejecutado` | Sin dato (prevista: `EVI-SEG-014` en `v1.0.0`) |
| `RSK-015` | `AS-011`, `AS-009`, `AS-001` | `AM-015`: Pérdida de conectividad Wi-Fi o caída de la API/BD junto a la cama durante `PN-05`, induciendo registros locales desincronizados o duplicados al reconectar. | `VU-015`: Permitir confirmar administraciones sin conexión contra datos obsoletos o carecer de protección idempotente tras la recuperación del servicio. | 4 | 4 | 16 | Alta | Sí (`≥12`) | `CTL-015`: Mantener caché móvil estrictamente en solo lectura con marca `lastSyncedAt`, deshabilitar el botón de confirmación de `PN-05` sin conexión y garantizar recuperación sin pérdida ni duplicación mediante `COMMIT` atómico + `UNIQUE(scheduled_dose_id)`. | `RF-014`, `RF-020`, `RN-003`, `RN-004`, `RNF-013`, `RNF-015`, `RNF-111` | Diseño, Implementación, Pruebas | `TC-211`, `TC-209` · `No ejecutado` | Sin dato (prevista: `EVI-SEG-015` en `v1.0.0`) |

---

## 3. Verificación de cobertura de activos y pruebas previstas

### 3.1 Cobertura de los 13 activos (`AS-001` a `AS-013`)

| Activo | Criticidad (`Activos_v0.md`) | Riesgos asociados | Controles que lo protegen |
|---|---|---|---|
| `AS-001` | Crítica | `RSK-001`, `RSK-002`, `RSK-003`, `RSK-004`, `RSK-005`, `RSK-006`, `RSK-010`, `RSK-011`, `RSK-015` | `CTL-001`..`CTL-006`, `CTL-010`, `CTL-011`, `CTL-015` |
| `AS-002` | Crítica | `RSK-001`, `RSK-003`, `RSK-007` | `CTL-001`, `CTL-003`, `CTL-007` |
| `AS-003` | Crítica | `RSK-003`, `RSK-004`, `RSK-005`, `RSK-006`, `RSK-007`, `RSK-008`, `RSK-013` | `CTL-003`..`CTL-008`, `CTL-013` |
| `AS-004` | Crítica | `RSK-009`, `RSK-014` | `CTL-009`, `CTL-014` |
| `AS-005` | Crítica | `RSK-010`, `RSK-014` | `CTL-010`, `CTL-014` |
| `AS-006` | Alta | `RSK-004`, `RSK-012` | `CTL-004`, `CTL-012` |
| `AS-007` | Alta | `RSK-012` | `CTL-012` |
| `AS-008` | Crítica | `RSK-011`, `RSK-013` | `CTL-011`, `CTL-013` |
| `AS-009` | Crítica | `RSK-002`, `RSK-006`, `RSK-007`, `RSK-008`, `RSK-009`, `RSK-013`, `RSK-015` | `CTL-002`, `CTL-006`..`CTL-009`, `CTL-013`, `CTL-015` |
| `AS-010` | Crítica | `RSK-002`, `RSK-008`, `RSK-009`, `RSK-011`, `RSK-012`, `RSK-014` | `CTL-002`, `CTL-008`, `CTL-009`, `CTL-011`, `CTL-012`, `CTL-014` |
| `AS-011` | Alta | `RSK-001`, `RSK-010`, `RSK-015` | `CTL-001`, `CTL-010`, `CTL-015` |
| `AS-012` | Alta | `RSK-013` | `CTL-013` |
| `AS-013` | Crítica | `RSK-014` | `CTL-014` |

### 3.2 Resumen de casos de prueba de seguridad previstos (`TC-201` a `TC-214`)

Todos los casos se encuentran en estado **`No ejecutado`** hasta contar con el código implementado y el entorno desplegado:

- `TC-201` a `TC-212`: definidos en `docs/02_seguridad/RNF_Seguridad_v1.md` (`RNF-101` a `RNF-112`).
- `TC-213`: verificación negativa de catálogo/dosis máximas y dispensación de lotes caducados o sin stock (`RSK-012`, `CTL-012`).
- `TC-214`: verificación de máquina de estados forzada por API directa y bloqueo de auto-validación farmacéutica (`RSK-005`, `RSK-006`, `CTL-005`, `CTL-006`).

---

## 4. Riesgos residuales documentados (§14.6)

Aun con el 100 % de los controles `CTL-001` a `CTL-015` implementados y verificados, persisten riesgos residuales inherentes al dominio clínico y al alcance de `v1.0.0` que deben declararse explícitamente:

| ID Residual | Riesgo origen | Descripción del riesgo residual | Causa de permanencia | Mitigación operativa / condición de aceptación |
|---|---|---|---|---|
| `RES-001` | `RSK-001`, `RSK-015` (`Procesos_v1.md` §PN-05) | **Administración física antes de confirmar en el sistema:** si Enfermería suministra el medicamento físicamente al paciente antes de pulsar «Confirmar» y en ese instante falla la red, la API o la BD, el fármaco ya fue administrado pero el registro permanece en estado `Dispensada`. | El software no puede observar ni revertir una acción física humana ejecutada fuera de secuencia respecto a la transacción digital. | Procedimiento clínico obligatorio de verificación previa (escanear QR y confirmar validaciones `RN-001`..`RN-005` antes del acto físico) y protocolo hospitalario de registro de contingencia ante caída de red. Se sugiere evaluar flujo en dos pasos (`RF-034`). |
| `RES-002` | `RSK-003` (`RN-002`) | **Reactividad cruzada de alergias no detectada automáticamente:** el sistema bloquea coincidencias exactas de principio activo, pero no detecta reacciones cruzadas entre familias farmacológicas (p. ej., penicilinas y cefalosporinas). | `Requisitos_v1.md` §1 deja explícitamente la reactividad cruzada fuera del alcance de `v1`. | Revisión clínica del Médico al prescribir (`PN-02`) y doble verificación del Farmacéutico en `PN-03` apoyada por el servicio externo de interacciones (`RF-028`). |
| `RES-003` | `RSK-010` (`AS-011`, `RNF-111`) | **Ventana de exposición en dispositivo compartido antes del timeout:** si un profesional abandona el móvil de enfermería o estación web sin cerrar sesión manualmente, otra persona físicamente presente podría operar con su sesión antes del cierre automático (5 min en móvil / 30 min TTL JWT en web). | Existe un compromiso entre usabilidad clínica junto a la cama (`RNF-007`) y tiempo de bloqueo por inactividad. | Política operativa de cierre manual al concluir cada ronda, bloqueo automático de 5 min en móvil (`CTL-010`), bloqueo de pantalla del sistema operativo Android y auditoría por usuario y dispositivo. |
| `RES-004` | `RSK-013` (`RF-029`, `RNF-112`) | **Error humano durante degradación manual por caída del servicio externo:** cuando el servicio de interacciones no responde, la validación continúa si el Farmacéutico confirma revisión manual explícita. | Bloquear indefinidamente `PN-03` ante caída externa afectaría la continuidad asistencial de pacientes críticos. | Aviso prominente «interacciones no verificadas», confirmación explícita obligatoria (no premarcada) y trazabilidad completa en `audit_logs` para revisión por Auditoría. |
| `RES-005` | `RSK-014` (`AS-013`) | **Gestión local de secretos sin HSM/vault dedicado:** en el entorno académico/local, los secretos residen en `.env` fuera de Git y en variables de entorno del contenedor. | Alcance de infraestructura local reproducible (`infra/docker-compose.yml`) sin gestor de secretos comercial. | Uso exclusivo de datos 100 % sintéticos, prohibición estricta de subir `.env`, escaneo `gitleaks` en CI (`CTL-014`) y rotación de claves en cualquier despliegue real futuro. |

---

## 5. Retroalimentación a `Requisitos_v1.md` (insumo para `RF-030+` — Juan)

Durante el análisis de riesgos se identificaron controles de seguridad que actualmente viven solo como `RNF-101..112` o notas de proceso, y que requieren reflejarse explícitamente como requisitos funcionales o precisiones en `docs/01_sistema/Requisitos_v1.md` (rango `RF-030+` a gestionar por Juan):

| Control / Riesgo origen | Brecha detectada en `Requisitos_v1.md` | Propuesta para `Requisitos_v1.md` (`RF-030+`) |
|---|---|---|
| `CTL-009` / `RSK-009` (`RNF-104`) | `RF-001` indica rechazar credenciales inválidas, pero no exige bloqueo temporal tras intentos fallidos ni su registro auditable. | **`RF-030` (propuesto):** bloquear temporalmente la cuenta/origen tras 5 intentos fallidos en 15 min devolviendo `429`/`423`, sin revelar qué credencial falló, y registrar el evento en auditoría. |
| `CTL-010` / `RSK-010` (`RNF-103`, `RNF-111`) | `RF-002` cubre solo cierre manual; no existe RF explícito de cierre automático por inactividad en móvil compartido ni caducidad de sesión. | **`RF-031` (propuesto):** cerrar sesión automáticamente tras inactividad (5 min en móvil compartido; expiración máxima de sesión 30 min) exigiendo nueva autenticación antes de cualquier operación protegida. |
| `CTL-005` / `RSK-005` (`PN-03`) | `Procesos_v1.md` §PN-03 prohíbe que el Farmacéutico valide una prescripción emitida por sí mismo, pero `RF-009` no incluye ese criterio de aceptación. | **`RF-032` (propuesto) o ampliación de `RF-009`:** impedir en servidor que el usuario validador sea el mismo usuario prescriptor (`prescribedById !== validatedById`), rechazando con `403` y auditando el intento. |
| `CTL-012` / `RSK-012` (`AS-006`) | `RF-012` cubre lotes, pero no existe RF explícito para gestionar/consultar de forma controlada el catálogo de medicamentos y dosis máximas diarias con auditoría. | **`RF-033` (propuesto):** restringir al rol autorizado la consulta/gestión del catálogo de medicamentos y límites máximos diarios, registrando todo cambio en `audit_logs` con valor anterior y nuevo. |
| `RES-001` / `RSK-001`, `RSK-015` (`PN-05`) | El riesgo abierto de administración física previa a la confirmación (`Procesos_v1.md` §PN-05) carece de requisito funcional de pre-verificación separada o registro de contingencia. | **`RF-034` (a evaluar por equipo):** incorporar paso explícito de *pre-verificación* en `PN-05` (QR + `RN-001`..`RN-005` aprobados antes de administrar físicamente) o procedimiento auditado de registro diferido por contingencia. |

---

## 6. Qué no se pudo verificar en esta versión

1. **Efectividad real de controles (`CTL-001` a `CTL-015`):** el backend NestJS, la base de datos PostgreSQL y la app móvil Expo aún no se encuentran implementados ni ejecutados; todos los casos `TC-201` a `TC-214` permanecen en estado `No ejecutado`.
2. **Confirmación de parámetros marcados como «propuesto»:** expiración JWT (30 min), ventana de bloqueo por fuerza bruta (15 min / 5 intentos) y cierre por inactividad móvil (5 min) siguen pendientes de ratificación formal por el equipo.
3. **Escaneo real `gitleaks` y pruebas dinámicas (OWASP ZAP / concurrencia):** pendientes de ejecución en CI y sobre la versión candidata `v1.0.0` para emitir `EVI-SEG-001` a `EVI-SEG-015`.
