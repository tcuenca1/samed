# Catálogo de requisitos de SAMed

Versión: v1 · 2026-12-14 · Responsable: Juan · Estado: Propuesto · Datos sintéticos

Fuentes: `docs/00_proyecto/Enunciado.md` §14, `docs/01_sistema/Ficha_SAMed_v1.md`, `docs/07_configuracion/Convencion_IDs.md`.
"Propuesto" junto a un valor = decisión de este documento, pendiente de que el equipo la confirme. "Sin dato" = falta y se indica quién lo aporta.

## 1. Reglas de negocio

| ID | Regla | Precisión propuesta |
|---|---|---|
| RN-001 | Solo se administra una prescripción en estado Validada. | La dosis, además, debe estar Dispensada (ver Procesos_v1 §0). |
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
| RF-026 | notificar a Enfermería las dosis pendientes próximas | PN-06 | — | alto | RF-13 | La alerta aparece 15 min antes de la hora programada (propuesto, configurable) |
| RF-027 | alertar las dosis atrasadas | PN-06 | — | crítico | RF-13 | Una dosis Programada o Dispensada con más de 30 min de atraso (propuesto) queda marcada y alertada |
| RF-028 | consultar un servicio externo de interacciones durante la validación | PN-03 | — | alto | RF-14 | La pantalla de validación muestra las interacciones que devuelve el servicio simulado |
| RF-029 | exigir revisión manual explícita cuando el servicio externo no responda | PN-03 | — | crítico | RF-14, RF-09 | Con el servicio caído se muestra "interacciones no verificadas"; validar exige confirmación y queda auditado |

## 3. Requisitos no funcionales (rango 001–099)

Los detalles de seguridad (`RNF-101+`, Neyls) y de confiabilidad y rendimiento (`RNF-201+`, Germán) aún no existen en el repositorio. Estas filas fijan la exigencia base.

| ID | El sistema debe… | PN | RN | Prioridad | Cubre | Criterio de aceptación |
|---|---|---|---|---|---|---|
| RNF-001 | aplicar un control a cada riesgo de prioridad alta | Transversal | — | crítico | RNF-01 | Cada riesgo alto de la matriz tiene control y prueba. Detalle: RNF-101+ |
| RNF-002 | restringir los datos clínicos al rol que los necesita | Transversal | — | crítico | RNF-02 | Administrador no obtiene historia clínica detallada por interfaz ni API. Detalle: RNF-101+ |
| RNF-003 | conservar consistentes stock, dosis y auditoría ante operaciones concurrentes | PN-04, PN-05 | RN-004, RN-006 | crítico | RNF-03 | Dos solicitudes simultáneas sobre la misma dosis producen un solo registro y el stock nunca es negativo |
| RNF-004 | cumplir un objetivo de disponibilidad definido | PN-05 | — | crítico | RNF-04 | Disponibilidad medida ≥ objetivo. Objetivo: Sin dato (Germán, RNF-201+) |
| RNF-005 | registrar los datos de fallos y recuperaciones para calcular MTTF, MTTR, MTBF y disponibilidad | Transversal | — | alto | RNF-05 | Cada fallo registrado tiene inicio, fin y componente; con ellos se reproducen los cálculos. Detalle: RNF-201+ |
| RNF-006 | registrar una administración dentro del tiempo de respuesta definido | PN-05 | — | alto | RNF-06 | Prueba de carga cumple el umbral. Umbral y carga: Sin dato (Germán, RNF-201+) |
| RNF-007 | permitir completar una administración sin ayuda | PN-05 | RN-005 | alto | RNF-07 | 5 de 5 participantes de prueba la completan en ≤ 2 min y sin errores de paciente (propuesto) |
| RNF-008 | funcionar en dos navegadores actuales | Transversal | — | alto | RNF-08 | Los flujos principales pasan en Chrome y Firefox (propuesto); se registran las versiones |
| RNF-009 | adaptar la web a escritorio y móvil | Transversal | — | medio | RNF-08 | A 1366×768 y 360×800 px (propuesto) no hay desplazamiento horizontal ni controles inaccesibles |
| RNF-010 | funcionar en las versiones de Android declaradas | PN-05, PN-06 | — | alto | RNF-09 | PN-05 y PN-06 pasan en la versión mínima declarada. Versión: Sin dato (Neyls) |
| RNF-011 | organizarse en módulos que separen interfaz, lógica y persistencia | Transversal | — | medio | RNF-10 | La revisión del código confirma que la interfaz no accede a la base de datos y que las reglas viven en el servidor |
| RNF-012 | mantener la cadena Requisito → Riesgo/Control → Especificación → Código → Prueba → Resultado → Evidencia | Transversal | — | crítico | RNF-11 | La matriz maestra no tiene requisitos críticos con columnas vacías |
| RNF-013 | recuperar el proceso de administración tras la caída de la API o la base de datos sin perder ni duplicar registros | PN-05 | RN-004, RN-006 | crítico | RNF-12 | Prueba de inyección de fallo: tras reiniciar, lo confirmado persiste y el reintento no duplica |
| RNF-014 | respaldar cada afirmación de cumplimiento con evidencia ligada a la versión evaluada | Transversal | — | crítico | RNF-13 | Cada EVI indica tag o commit, ambiente, fecha, pasos y resultado |
| RNF-015 | impedir registrar administraciones desde el móvil sin conexión (propuesto) | PN-05 | RN-003, RN-004 | crítico | RNF-03, RNF-12 | Sin conexión se ve la última lista con aviso de su antigüedad y el botón de confirmar está bloqueado |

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
| RF-01 | RF-001, RF-002 |
| RF-02 | RF-003 |
| RF-03 | RF-004, RF-005 |
| RF-04 | RF-006 a RF-009, RF-011 a RF-016 |
| RF-05 | RF-007, RF-009, RF-010, RF-013, RF-016 |
| RF-06 | RF-014 |
| RF-07 | RF-017 |
| RF-08 | RF-018 |
| RF-09 | RF-019, RF-020, RF-029 |
| RF-10 | RF-021, RF-022 |
| RF-11 | RF-022, RF-023, RF-024 |
| RF-12 | RF-025 |
| RF-13 | RF-026, RF-027 |
| RF-14 | RF-028, RF-029 |
| RNF-01 | RNF-001 |
| RNF-02 | RNF-002 |
| RNF-03 | RNF-003, RNF-015 |
| RNF-04 | RNF-004 |
| RNF-05 | RNF-005 |
| RNF-06 | RNF-006 |
| RNF-07 | RNF-007 |
| RNF-08 | RNF-008, RNF-009 |
| RNF-09 | RNF-010 |
| RNF-10 | RNF-011 |
| RNF-11 | RNF-012 |
| RNF-12 | RNF-013, RNF-015 |
| RNF-13 | RNF-014 |

## 6. Pendientes

- Sin dato: objetivo de disponibilidad, tiempo de respuesta y carga (Germán); versiones de Android (Neyls); máximos diarios del catálogo sintético (Juan con Germán).
- Por confirmar: todo valor marcado "propuesto" y las precisiones de la §1.
- El acceso de emergencia (Ficha §7) queda fuera de esta línea base: es el candidato a requisito contradictorio frente a RN-001.
