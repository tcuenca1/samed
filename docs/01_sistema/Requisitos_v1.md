# Catálogo de requisitos de SAMed

Versión: v1 · 2026-12-14 (actualizado 2026-12-15 con controles de seguridad y objetivos de confiabilidad) · Responsable: Juan · Estado: Propuesto · Datos sintéticos

Fuentes: `docs/00_proyecto/Enunciado.md` §14, `docs/01_sistema/Ficha_SAMed_v1.md`, `docs/07_configuracion/Convencion_IDs.md`, `docs/02_seguridad/RNF_Seguridad_v1.md`, `docs/02_seguridad/Matriz_Seguridad_v1.md`, `docs/03_confiabilidad/Plan_Inyeccion_Fallos_v1.md`.
"Propuesto" junto a un valor = decisión pendiente de que el equipo la confirme. Los valores aprobados en `ACT-002` (aviso previo de 15 min, atraso de 30 min, bloqueo sin conexión `RNF-015`, Android 11 / API 30) ya no llevan la etiqueta. "Sin dato" = falta y se indica quién lo aporta.

## 1. Reglas de negocio

| ID | Regla | Precisión propuesta |
|---|---|---|
| RN-001 | Solo se administra una prescripción en estado Validada. | La dosis, además, debe estar Dispensada (ver Procesos_v1 §0). Única excepción: emergencia acotada de `RF-034` (§2.2). |
| RN-002 | No se administra si el paciente tiene alergia registrada al principio activo. | Coincidencia exacta de principio activo; la reactividad cruzada queda fuera de v1. |
| RN-003 | No se supera la dosis máxima diaria. | Suma por paciente y principio activo, de todas sus prescripciones, en las últimas 24 h. Los máximos salen del catálogo sintético. |
| RN-004 | Una dosis programada no se administra dos veces. | También ante solicitudes simultáneas o reintentos. |
| RN-005 | Se verifica al paciente (pulsera/QR) antes de registrar. | El QR leído debe corresponder al paciente de la dosis. |
| RN-006 | Toda administración queda en auditoría. | Sin registro de auditoría no hay administración (misma transacción). |

## 2. Requisitos funcionales

| ID | El sistema debe… | PN | RN | Prioridad | Cubre | Criterio de aceptación |
|---|---|---|---|---|---|---|
| RF-001 | permitir iniciar sesión con usuario y contraseña | Transversal | — | crítico | RF-01 | Con credenciales válidas y usuario activo entra; con inválidas se rechaza sin indicar cuál dato falló |
| RF-002 | permitir cerrar la sesión | Transversal | — | alto | RF-01 | Tras cerrar, una petición con la sesión anterior responde 401 |
| RF-003 | autorizar cada operación protegida en el servidor según el rol | Transversal | — | crítico | RF-02 | Cada uno de los 5 roles que invoque por API una operación no permitida recibe 403 y no cambia ningún dato |
| RF-004 | permitir al Administrador crear usuarios con un rol | Transversal | — | alto | RF-03 | El usuario creado inicia sesión y solo accede a las operaciones de su rol |
| RF-005 | permitir al Administrador activar o desactivar usuarios | Transversal | — | alto | RF-03 | Un usuario desactivado no inicia sesión ni opera con una sesión ya abierta |
| RF-006 | permitir registrar la admisión de un paciente | PN-01 | — | alto | RF-04 | El paciente queda con identificador único y código QR |
| RF-007 | permitir al Médico registrar alergias a principios activos | PN-01 | RN-002 | crítico | RF-04, RF-05 | La alergia registrada se muestra en la ficha y se aplica en la siguiente verificación |
| RF-008 | permitir al Médico emitir una prescripción (medicamento, dosis, vía, frecuencia, duración) | PN-02 | — | crítico | RF-04 | Con todos los campos pasa a Prescrita y queda ligada al Médico y al paciente |
| RF-009 | permitir al Farmacéutico validar o rechazar una prescripción | PN-03 | RN-002, RN-003 | crítico | RF-04, RF-05 | Pasa a Validada o Rechazada; el rechazo exige motivo |
| RF-010 | bloquear la validación cuando exista alergia registrada o exceso de dosis máxima | PN-03 | RN-002, RN-003 | crítico | RF-05 | El intento devuelve el motivo y la prescripción sigue en Prescrita |
| RF-011 | generar las dosis programadas al validar una prescripción | PN-03 | RN-004 | crítico | RF-04 | Cada dosis tiene identificador y hora; la cantidad coincide con frecuencia × duración |
| RF-012 | permitir al Farmacéutico registrar lotes con cantidad y caducidad | PN-04 | — | alto | RF-04 | El stock refleja el lote registrado |
| RF-013 | permitir dispensar una dosis desde un lote con stock y no caducado | PN-04 | RN-001 | crítico | RF-04, RF-05 | La dosis pasa a Dispensada y el stock baja; sin stock o caducado se rechaza |
| RF-014 | permitir a Enfermería registrar la administración de una dosis (web y móvil) | PN-05 | RN-001 a RN-006 | crítico | RF-04, RF-06 | Criterios CA-00 a CA-06 (§4) |
| RF-015 | permitir a Enfermería registrar la omisión de una dosis con motivo | PN-05 | — | alto | RF-04 | La dosis pasa a Omitida y conserva motivo, usuario y hora |
| RF-016 | permitir al Médico suspender una prescripción | PN-02 | RN-001 | crítico | RF-04, RF-05 | Las dosis no administradas se cancelan y no admiten administración |
| RF-017 | permitir consultar, desde cualquier elemento, el historial de una prescripción y sus dosis | PN-02 a PN-05 | — | alto | RF-07 | Muestra prescripción, validación, dispensación y administración con actor y hora |
| RF-018 | validar los datos de entrada en la interfaz y en el servidor | Transversal | — | crítico | RF-08 | Una entrada inválida (p. ej. dosis ≤ 0) se rechaza en la interfaz y también enviada directo a la API |
| RF-019 | responder a errores sin exponer detalles internos | Transversal | — | alto | RF-09 | La respuesta no contiene trazas, consultas ni secretos; incluye un identificador del error |
| RF-020 | revertir por completo una operación que falle a mitad | PN-03 a PN-05 | RN-006 | crítico | RF-09 | Forzando un fallo en una operación, no quedan cambios parciales |
| RF-021 | registrar en auditoría accesos, operaciones críticas y cambios de estado | Transversal | RN-006 | crítico | RF-10 | Cada evento guarda usuario, acción, entidad, resultado y fecha |
| RF-022 | permitir al Auditor consultar y filtrar la auditoría en solo lectura | Transversal | — | alto | RF-10, RF-11 | Filtra por usuario, paciente y fechas; no existe operación para editar o borrar |
| RF-023 | permitir buscar pacientes por nombre o identificador | PN-01 | — | medio | RF-11 | Devuelve solo coincidencias y solo a roles autorizados |
| RF-024 | listar las dosis pendientes filtradas por paciente y hora | PN-05, PN-06 | — | alto | RF-11 | No incluye dosis Administradas, Omitidas ni Canceladas |
| RF-025 | generar un tablero de dosis administradas, omitidas y atrasadas por rango de fechas | PN-05, PN-06 | — | medio | RF-12 | Los totales coinciden con los registros de un conjunto de datos de prueba |
| RF-026 | notificar a Enfermería las dosis pendientes próximas | PN-06 | — | alto | RF-13 | La alerta aparece 15 min antes de la hora programada (`ACT-002`, configurable) |
| RF-027 | alertar las dosis atrasadas | PN-06 | — | crítico | RF-13 | Una dosis Programada o Dispensada con más de 30 min de atraso (`ACT-002`) queda marcada y alertada |
| RF-028 | consultar un servicio externo de interacciones durante la validación | PN-03 | — | alto | RF-14 | La pantalla de validación muestra las interacciones que devuelve el servicio simulado |
| RF-029 | exigir revisión manual explícita cuando el servicio externo no responda | PN-03 | — | crítico | RF-14, RF-09 | Con el servicio caído se muestra "interacciones no verificadas"; validar exige confirmación y queda auditado |

### 2.1 Requisitos funcionales derivados de controles (RF-030 en adelante)

Nacen de `Matriz_Seguridad_v1.md` (`CTL-xxx`, `RSK-xxx`) y de `Plan_Inyeccion_Fallos_v1.md` (`RSK-1xx`, `RNF-201+`). Los valores marcados "propuesto" siguen sin ratificar. Los RF-001 a RF-029 no se tocaron.

| ID | El sistema debe… | PN | RN | Prioridad | Cubre | CTL / RSK | Criterio de aceptación |
|---|---|---|---|---|---|---|---|
| RF-030 | bloquear temporalmente el inicio de sesión tras 5 intentos fallidos consecutivos en 15 min (propuesto) | Transversal | — | alto | RF-01 | `CTL-009` / `RSK-009` | El 6.º intento dentro de la ventana responde 429 o 423 durante 15 min de bloqueo (propuesto), con el mismo mensaje que una contraseña errónea; al terminar el bloqueo, credenciales válidas permiten entrar |
| RF-031 | cerrar automáticamente la sesión de la app móvil tras 5 min sin interacción (propuesto) | PN-05, PN-06 | — | crítico | RF-01 | `CTL-010` / `RSK-010` | Tras 5 min sin interacción la app pide iniciar sesión y una petición con el token anterior responde 401 |
| RF-032 | impedir que quien emitió una prescripción la valide | PN-03 | RN-001 | crítico | RF-02 | `CTL-005` / `RSK-005` | Si el usuario que valida es el mismo que emitió la prescripción, el servidor responde 403, la prescripción sigue Prescrita y el intento queda auditado |
| RF-033 | permitir al Farmacéutico modificar el catálogo de medicamentos y sus dosis máximas diarias, guardando en auditoría el valor anterior y el nuevo | PN-03, PN-04 | RN-003 | alto | RF-04, RF-10 | `CTL-012` / `RSK-012` | Un cambio de dosis máxima hecho por el Farmacéutico genera un evento con usuario, valor anterior y valor nuevo; el mismo cambio hecho por otro rol responde 403 y no altera el valor |
| RF-034 | permitir, solo en emergencia, que Enfermería administre una dosis de una prescripción Prescrita (sin validación farmacéutica previa ni dispensación estándar) cuando se cumplan **todas** las condiciones de la §2.2, y avisar a Farmacia para su validación retrospectiva | PN-05 | RN-001 (acotada, §2.2), RN-002 a RN-006 | crítico | RF-06 | `INC-001` (`ESP-001v2`, `ESP-007`) | Con `emergencyOverride = true`, motivo de al menos 10 caracteres, prescripción Prescrita y medicamento del kit de emergencia, se registra la administración y se crea la alerta a Farmacia; si falta cualquiera de las condiciones, o falla alergia, dosis máxima, duplicidad, QR o auditoría, se rechaza y la dosis queda sin administrar (casos de la §2.2) |
| RF-035 | registrar en auditoría cada rechazo 403 y cada bloqueo de inicio de sesión | Transversal | — | crítico | RF-10 | `CTL-006`, `CTL-009` / `RSK-006`, `RSK-009` | Cada 403 y cada bloqueo genera un registro con usuario (o identificador del intento), acción, entidad, resultado y fecha UTC |
| RF-036 | expirar la sesión a los 30 min como máximo (propuesto) y exigir nueva autenticación | Transversal | — | crítico | RF-01 | `CTL-010` / `RSK-010` | Un token con más de 30 min recibe 401 en cualquier operación protegida |
| RF-037 | exponer un servicio de estado (`GET /health`) que indique si la API y la base de datos responden | Transversal | — | alto | RNF-04, RNF-05 | Sin `CTL` (`RSK-100`, `RSK-101`) | Con API y base de datos activas responde 200; con la base de datos detenida responde 503; el cuerpo no incluye datos clínicos, trazas ni secretos |
| RF-038 | exigir autenticación multifactor (TOTP RFC 6238 con elevación de sesión de 15 min y códigos de respaldo de un solo uso) en las operaciones críticas: administrar (estándar y de emergencia), validar, dispensar, suspender y gestionar usuarios | Transversal | — | crítico | RF-01 | `CTL-016`..`CTL-018` / `RSK-016`..`RSK-018` | Sin verificación MFA vigente la operación crítica responde 403 `MFA_REQUIRED` sin cerrar la sesión; con verificación vigente se ejecuta; vale también para la emergencia de `RF-034`; las sesiones anteriores siguen operando en consultas (`RFC-001`, `ESP-008` / `INV-008`, `RNF-113`) |

### 2.2 Administración de emergencia (`RF-034`, `INC-001`)

`RF-034` nace del incidente `INC-001` (requisito nuevo que choca con `RN-001`). El requisito se formula **acotado**: no deja de verificar al paciente, la alergia, la dosis máxima, la duplicidad ni la auditoría; solo permite que la administración ocurra antes de la validación farmacéutica y de la dispensación estándar. Su sustento formal está en `docs/05_especificacion/Especificacion_Formal_v2.md` (`ESP-001v2`/`INV-001v2` y `ESP-007`/`INV-007`) y su análisis en `docs/09_cambios/INC-001/Informe_INC-001_v1.md`. Los valores marcados "propuesto" esperan la decisión del CCB.

**Condiciones. Solo se permite si se cumplen todas** (si falla una, la solicitud se rechaza, se audita y la dosis no se administra):

| | Condición | Observación |
|---|---|---|
| a | Quien administra es Enfermería, autenticada y con sesión vigente | Igual que `RF-014`; autorización en el servidor (`RF-003`) |
| b | La solicitud trae `emergencyOverride = true` de forma explícita | Si falta o es `false`, rige `RN-001` sin cambios |
| c | La solicitud trae un motivo clínico de emergencia de al menos 10 caracteres | Se cuentan sin los espacios de los extremos (propuesto) |
| d | La prescripción está en estado Prescrita | Nunca Borrador, Rechazada, Suspendida ni Cancelada. Validada y Completada siguen el flujo estándar |
| e | El medicamento pertenece al kit de emergencia | Lista del kit: **Sin dato** (la aporta Juan con Germán; hoy el catálogo no tiene ese atributo) |
| f | Se escanea el QR exacto del paciente | `RN-005`, sin excepción |
| g | El paciente no tiene alergia al principio activo | `RN-002`, sin excepción |
| h | No se supera la dosis máxima de 24 h, contando también las administraciones de emergencia | `RN-003`, sin excepción |
| i | La dosis no está ya administrada | `RN-004`, sin excepción |
| j | La administración, su auditoría y la alerta a Farmacia se guardan en una sola transacción | `RN-006` ampliada: si no se puede guardar la alerta o la auditoría, no se administra |

**Después de administrar:**
- Se crea una alerta obligatoria a Farmacia para que un Farmacéutico haga la **validación retrospectiva en un máximo de 30 min** (propuesto, `ACT-005`). Si el plazo vence sin revisión, el sistema lo señala (mecanismo: **Sin dato**, Germán).
- El Farmacéutico que revisa no puede ser quien emitió la prescripción (`RF-032`).
- La administración ya registrada no se modifica ni se borra: la revisión solo la confirma u objeta, y deja auditoría.

**Casos de aceptación de `RF-034`:**

| Caso | Dado / Cuando | Entonces |
|---|---|---|
| E-1 | Todas las condiciones de la tabla se cumplen | Se registra la administración, se audita como emergencia y se crea la alerta a Farmacia con plazo de 30 min |
| E-2 | `emergencyOverride` ausente o `false`, prescripción Prescrita | Se rechaza (`RN-001`) con el estado encontrado y se audita |
| E-3 | `emergencyOverride = true` y motivo de menos de 10 caracteres | Se rechaza y se audita |
| E-4 | `emergencyOverride = true` y prescripción Borrador, Rechazada, Suspendida o Cancelada | Se rechaza y se audita |
| E-5 | `emergencyOverride = true` y medicamento fuera del kit | Se rechaza y se audita |
| E-6 | Se cumplen b a e, pero hay alergia, dosis máxima superada, dosis ya administrada o QR distinto | Se rechaza por esa regla y se audita |
| E-7 | Se cumplen todas las condiciones, pero falla guardar la auditoría o la alerta | No queda administración ni dosis de emergencia; se informa el error |
| E-8 | El Farmacéutico que revisa es quien emitió la prescripción | La revisión responde 403 y queda auditada |

Los casos de prueba (`TC-`) de `RF-034` aún no existen: **Sin dato** (Juan los propone en su rango `TC-001..099`).


## 3. Requisitos no funcionales (rango 001–099)

Los detalles de seguridad (`RNF-101` a `RNF-112`, Neyls, en `RNF_Seguridad_v1.md`) y de confiabilidad y rendimiento (`RNF-201` a `RNF-206`, Germán, en `Plan_Inyeccion_Fallos_v1.md`) están en sus propios documentos. Estas filas fijan la exigencia base.

| ID | El sistema debe… | PN | RN | Prioridad | Cubre | Criterio de aceptación |
|---|---|---|---|---|---|---|
| RNF-001 | aplicar un control a cada riesgo de prioridad alta | Transversal | — | crítico | RNF-01 | Cada riesgo alto de la matriz tiene control y prueba. Detalle: RNF-101+ |
| RNF-002 | restringir los datos clínicos al rol que los necesita | Transversal | — | crítico | RNF-02 | Administrador no obtiene historia clínica detallada por interfaz ni API. Detalle: RNF-101+ |
| RNF-003 | conservar consistentes stock, dosis y auditoría ante operaciones concurrentes | PN-04, PN-05 | RN-004, RN-006 | crítico | RNF-03 | Dos solicitudes simultáneas sobre la misma dosis producen un solo registro y el stock nunca es negativo |
| RNF-004 | cumplir un objetivo de disponibilidad definido | PN-05 | — | crítico | RNF-04 | Disponibilidad ≥ 98.0 % en la ventana controlada de 60 min definida en `RNF-201` (`MET-001`) |
| RNF-005 | registrar los datos de fallos y recuperaciones para calcular MTTF, MTTR, MTBF y disponibilidad | Transversal | — | alto | RNF-05 | Cada fallo registrado tiene inicio, fin y componente; con ellos se reproducen los cálculos con los umbrales de `RNF-202` (MTTR ≤ 1 min) y `RNF-203` (MTTF ≥ 60 min, MTBF ≥ 61 min) |
| RNF-006 | registrar una administración dentro del tiempo de respuesta definido | PN-05 | — | alto | RNF-06 | La prueba de carga cumple los umbrales de `RNF-204`: p95 ≤ 500 ms, p99 ≤ 1000 ms y error < 1 % con 20 usuarios concurrentes durante 2 min |
| RNF-007 | permitir completar una administración sin ayuda | PN-05 | RN-005 | alto | RNF-07 | 5 de 5 participantes de prueba la completan en ≤ 2 min y sin errores de paciente (propuesto) |
| RNF-008 | funcionar en dos navegadores actuales | Transversal | — | alto | RNF-08 | Los flujos principales pasan en Chrome y Firefox (propuesto); se registran las versiones |
| RNF-009 | adaptar la web a escritorio y móvil | Transversal | — | medio | RNF-08 | A 1366×768 y 360×800 px (propuesto) no hay desplazamiento horizontal ni controles inaccesibles |
| RNF-010 | funcionar en las versiones de Android declaradas | PN-05, PN-06 | — | alto | RNF-09 | PN-05 y PN-06 pasan en Android 11 (API 30), versión mínima declarada en `RNF_Seguridad_v1.md` §2 (`ACT-002`) |
| RNF-011 | organizarse en módulos que separen interfaz, lógica y persistencia | Transversal | — | medio | RNF-10 | La revisión del código confirma que la interfaz no accede a la base de datos y que las reglas viven en el servidor |
| RNF-012 | mantener la cadena Requisito → Riesgo/Control → Especificación → Código → Prueba → Resultado → Evidencia | Transversal | — | crítico | RNF-11 | La matriz maestra no tiene requisitos críticos con columnas vacías |
| RNF-013 | recuperar el proceso de administración tras la caída de la API o la base de datos sin perder ni duplicar registros | PN-05 | RN-004, RN-006 | crítico | RNF-12 | Prueba de inyección de fallo: tras reiniciar, lo confirmado persiste y el reintento no duplica |
| RNF-014 | respaldar cada afirmación de cumplimiento con evidencia ligada a la versión evaluada | Transversal | — | crítico | RNF-13 | Cada EVI indica tag o commit, ambiente, fecha, pasos y resultado |
| RNF-015 | impedir registrar administraciones desde el móvil sin conexión (`ACT-002`) | PN-05 | RN-003, RN-004 | crítico | RNF-03, RNF-12 | Sin conexión se ve la última lista con aviso de su antigüedad y el botón de confirmar está bloqueado |

## 4. Criterios de aceptación del proceso crítico (PN-05)

**CA-00 · Caso feliz**
- Dado una prescripción Validada, una dosis Dispensada, sin alergia, dentro del máximo diario, y una enfermera autenticada
- Cuando escanea el QR del paciente correcto y confirma la administración
- Entonces la dosis pasa a Administrada con usuario y hora, y se crea el registro de auditoría

**CA-01 · RN-001**
- Dado una dosis cuya prescripción no está Validada (Borrador, Prescrita, Rechazada, Suspendida, Cancelada o Completada)
- Cuando Enfermería intenta administrarla
- Entonces el sistema rechaza, indica el estado, no cambia la dosis y audita el intento

**CA-02 · RN-002**
- Dado un paciente con alergia al principio activo, registrada incluso después de la validación
- Cuando Enfermería intenta administrar
- Entonces el sistema bloquea, muestra la alergia y audita el intento

**CA-03 · RN-003**
- Dado que lo administrado en las últimas 24 h más la dosis actual supera el máximo diario (igualarlo está permitido)
- Cuando Enfermería intenta administrar
- Entonces el sistema bloquea, muestra acumulado y máximo, y audita el intento

**CA-04 · RN-004**
- Dado una dosis ya Administrada, o dos solicitudes simultáneas sobre la misma dosis
- Cuando se intenta administrar
- Entonces existe una sola administración y la otra solicitud recibe "dosis ya administrada" y queda auditada

**CA-05 · RN-005**
- Dado una dosis del paciente A
- Cuando se escanea el QR del paciente B, un QR inválido, o se intenta confirmar sin escanear
- Entonces el sistema no permite registrar y audita el intento

**CA-06 · RN-006**
- Dado que el registro de auditoría no puede escribirse
- Cuando Enfermería confirma una administración válida
- Entonces la operación se revierte completa, la dosis sigue Dispensada y se informa el error

## 5. Cobertura contra el enunciado

| Enunciado | Cubierto por |
|---|---|
| RF-01 | RF-001, RF-002, RF-030, RF-031, RF-036 |
| RF-02 | RF-003, RF-032 |
| RF-03 | RF-004, RF-005 |
| RF-04 | RF-006 a RF-009, RF-011 a RF-016, RF-033 |
| RF-05 | RF-007, RF-009, RF-010, RF-013, RF-016 |
| RF-06 | RF-014, RF-034 |
| RF-07 | RF-017 |
| RF-08 | RF-018 |
| RF-09 | RF-019, RF-020, RF-029 |
| RF-10 | RF-021, RF-022, RF-033, RF-035 |
| RF-11 | RF-022, RF-023, RF-024 |
| RF-12 | RF-025 |
| RF-13 | RF-026, RF-027 |
| RF-14 | RF-028, RF-029 |
| RNF-01 | RNF-001 |
| RNF-02 | RNF-002 |
| RNF-03 | RNF-003, RNF-015 |
| RNF-04 | RNF-004, RF-037 |
| RNF-05 | RNF-005, RF-037 |
| RNF-06 | RNF-006 |
| RNF-07 | RNF-007 |
| RNF-08 | RNF-008, RNF-009 |
| RNF-09 | RNF-010 |
| RNF-10 | RNF-011 |
| RNF-11 | RNF-012 |
| RNF-12 | RNF-013, RNF-015 |
| RNF-13 | RNF-014 |

## 6. Pendientes

- Sin dato: máximos diarios del catálogo sintético (Juan con Germán). Los umbrales de disponibilidad, rendimiento y versión de Android ya están enlazados en `RNF-004`, `RNF-005`, `RNF-006` y `RNF-010`; ningún valor ha sido medido todavía.
- Por confirmar: lo que sigue marcado "propuesto" (5 intentos en 15 min, bloqueo de 15 min, cierre a los 5 min, sesión de 30 min, `RNF-007`, `RNF-008`, `RNF-009` y las precisiones de la §1).
- El acceso de emergencia (Ficha §7) dejó de estar fuera de la línea base: se define como `RF-034` (§2.2) a raíz de `INC-001`. Pendiente la decisión del CCB (`ACT-005`) y la lista del kit de emergencia (Sin dato).

## 7. Retroalimentación de controles

### 7.1 Controles de seguridad y requisito que los implementa

| Control | Riesgo | Requisito que lo implementa | Observación |
|---|---|---|---|
| `CTL-001` | `RSK-001` | RF-014, `CA-05`, `RNF-109` | Sin RF nuevo |
| `CTL-002` | `RSK-002` | RF-014, RF-020, `CA-04`, `RNF-003` | Sin RF nuevo |
| `CTL-003` | `RSK-003` | RF-007, RF-010, `CA-02` | Sin RF nuevo |
| `CTL-004` | `RSK-004` | RF-010, `CA-03` | Sin RF nuevo |
| `CTL-005` | `RSK-005` | RF-016, RF-032, `CA-01` | Separación de funciones: RF-032 |
| `CTL-006` | `RSK-006` | RF-003, RF-035 | Auditoría de 403: RF-035 |
| `CTL-007` | `RSK-007` | `RNF-002`, `RNF-108` | Sin RF nuevo |
| `CTL-008` | `RSK-008` | RF-018, RF-019 | Sin RF nuevo |
| `CTL-009` | `RSK-009` | RF-001, RF-030, RF-035 | Bloqueo: RF-030; contraseñas con hash: `RNF-102` |
| `CTL-010` | `RSK-010` | RF-002, RF-005, RF-031, RF-036 | Móvil: RF-031; sesión máxima: RF-036; almacenamiento seguro: `RNF-111` |
| `CTL-011` | `RSK-011` | RF-020, RF-021, RF-022, `CA-06` | Sin RF nuevo |
| `CTL-012` | `RSK-012` | RF-012, RF-013, RF-033 | Catálogo: RF-033 |
| `CTL-013` | `RSK-013` | RF-028, RF-029 | Tiempo límite: `RNF-112`, `RNF-206` |
| `CTL-014` | `RSK-014` | RF-019 | Escaneo de secretos: `RNF-110` |
| `CTL-015` | `RSK-015` | RNF-015, RNF-013 | Sin RF nuevo |

### 7.2 Escenarios de fallo de confiabilidad

| Escenario | Riesgo | Requisito | Observación |
|---|---|---|---|
| `FAL-001`, `FAL-002` | `RSK-100`, `RSK-101` | RNF-004, RNF-005, RNF-013, RF-037 | Umbrales en `RNF-201`, `RNF-202`, `RNF-205` |
| `FAL-003` | `RSK-102` | RF-028, RF-029 | `RNF-206` |
| `FAL-004` | `RSK-103` | RNF-015 | Sin RF nuevo |
| `FAL-005` | `RSK-104` | RF-020, RF-021 | `CA-06` |
| `FAL-006` | `RSK-105` | RF-014, RNF-003 | `CA-04` |
| `FAL-007`, `FAL-008` | `RSK-106`, `RSK-107` | RNF-005, RNF-013 | Rotación de logs y respaldo son procedimientos de operación; no se convierten en RF |

### 7.3 Lo que no se convirtió en requisito

- `RF-034` estuvo reservado para la pre-verificación en PN-05 que propone `Matriz_Seguridad_v1.md` §5 (`RES-001`). Por `INC-001` se le asigna ahora la administración de emergencia acotada (§2.2). **Choque de IDs:** `Matriz_Seguridad_v1.md` (`RES-001`, §5) todavía cita `RF-034` como pre-verificación. La pre-verificación sigue sin redactar y sin ID; si el equipo la acepta, necesita un ID nuevo (`RF-038` ya lo ocupa la MFA de `RFC-001` por `ERR-008`, así que el siguiente libre es `RF-039`, a asignar por Terry) y una decisión del CCB (RFC si cambia el flujo). Quien lea `RF-034` en `Matriz_Seguridad_v1.md` debe leer esta sección.
- Numeración frente a la propuesta de `Matriz_Seguridad_v1.md` §5: `RF-030`, `RF-032` y `RF-033` coinciden con lo propuesto. El cierre automático y la expiración de sesión, que allí van juntos en `RF-031`, se separaron en `RF-031` y `RF-036` (un comportamiento por requisito). Quien cite `RF-034` en esa matriz (`RES-001`) debe leer esta sección.
