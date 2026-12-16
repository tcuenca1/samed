# Expediente Cleanroom del módulo de administración de dosis

ID: `CI-401` · Versión: `v1` · Fecha: `2026-12-15` · Dueño: Juan · Estado: `Propuesto` · Datos 100 % sintéticos

Fuentes: `docs/05_especificacion/Especificacion_Formal_v1.md` (`CI-402`, `ESP-001` a `ESP-006`, `INV-001` a `INV-006`, `H-01` a `H-14`), `docs/01_sistema/Requisitos_v1.md` (`CI-102`), `docs/01_sistema/Procesos_v1.md` (`CI-103`, `PN-05`), `docs/01_sistema/Modelo_Datos_v1.md` (`CI-105`), `docs/01_sistema/Arquitectura_v1.md` (`CI-104`), `docs/07_configuracion/Plan_GC_v1.md`, `packages/shared/openapi.yaml`.

## 0. Qué es y qué no es este documento

- Abre el expediente: define alcance y equipos, y especifica los tres incrementos (`INC-CR-1` a `INC-CR-3`) con caja negra, caja de estado y caja clara.
- **No hay diseño, código, verificación ni certificación todavía.** `apps/api` está vacío. Las columnas de ejecución de la §6 están en `Pendiente`; ningún resultado, métrica ni nivel de confiabilidad se afirma aquí.
- Reutiliza sin cambios las definiciones de la especificación formal (`administrarDosis`, `PRE-00k`, `acum`, `motivo`). Si algo de aquí contradice a `ESP-00k`, vale la especificación formal.
- Las etiquetas `H-15` a `H-18` (§7) continúan la serie `H-01` a `H-14` de la especificación formal; son locales, no IDs de la convención.

## 1. Alcance del módulo Cleanroom

| Zona | Contenido | Enfoque |
|---|---|---|
| **Módulo Cleanroom** | `apps/api/src/administrations/`, proceso `PN-05`, operación `POST /doses/{doseId}/administer` (`RF-014`, `RN-001` a `RN-006`), y el bloqueo sin conexión del cliente móvil (`RNF-015`) | Prevención de defectos: especificación formal → diseño → verificación → certificación estadística |
| **Resto del sistema** | Autenticación, usuarios, pacientes, prescripción, validación y dispensación (`PN-01` a `PN-04`), alertas (`PN-06`), auditoría de consulta, tablero, interfaz web, `omit` (`RF-015`) y lista de pendientes (`RF-024`) | Detección y corrección de defectos (pruebas y revisión habituales) |

`omit` y `GET /doses/pending` viven en el mismo directorio que `administrarDosis` pero **no entran en los incrementos** (`H-16`).

### Equipos

| Equipo | Responsable | Responde de |
|---|---|---|
| Especificación | Juan | `ESP`, `INV`, este expediente, cajas negra y de estado |
| Desarrollo | Germán | Diseño y código a partir de la especificación (caja clara) |
| Verificación | Neyls | Verificación de la caja clara contra la especificación y el modelo Alloy (`PRO-001` a `PRO-006`, `CI-501`) |
| Certificación | Terry | Pruebas estadísticas de uso, criterios de aceptación y línea base |

La separación es la regla Cleanroom: quien especifica, quien escribe el código, quien verifica y quien certifica no son la misma persona.

### Enfoque Cleanroom frente a detección-corrección

| Aspecto | Cleanroom (módulo `administrations`) | Detección-corrección (resto) |
|---|---|---|
| Dónde se atacan los defectos | Antes de escribir código: especificación y verificación del diseño | Después: pruebas y corrección |
| Entrada del desarrollo | `ESP`/`INV` y cajas ya cerradas | Requisitos y criterios de aceptación |
| Prueba | La hace el equipo de certificación, sobre incrementos ya verificados | La hace quien desarrolla, durante el desarrollo |
| Medida de calidad | Certificación estadística por perfil de uso | Resultados de las pruebas ejecutadas |
| Entrega | Incrementos acumulativos con etiqueta `inc-1`, `inc-2`, `inc-3` | Entrega continua por rama |

Esta tabla describe el método, no resultados. La comparación con datos reales (defectos por módulo, `MET-009`) queda en `Sin dato` hasta que existan mediciones (Terry).

## 2. Cómo se leen las tres cajas

- **Caja negra:** historia de estímulos → respuestas, vista desde fuera, sin mirar el estado interno.
- **Caja de estado:** el estado que se retiene entre invocaciones y cómo cambia con cada estímulo. Aquí el estado es el de la BD más el del cliente móvil.
- **Caja clara:** pasos del diseño, cada uno con la condición que debe cumplir al terminar y la pregunta que Verificación debe poder responder "sí" sin ejecutar código.

Estímulo de entrada: `S = (u, d, q, n)` y el instante `t` del servidor. Respuestas: las de `motivo` de `Especificacion_Formal_v1.md` §2. Los códigos HTTP salen de `openapi.yaml`: `201` éxito, `400` entrada inválida, `401`/`403` autenticación/rol, `404` no existe, `409` duplicidad (`RN-004`), `422` regla violada (`RN-001`, `RN-002`, `RN-003`, `RN-005`). El contrato no lista un `5xx` para este endpoint: el código de `AUDITORIA_NO_ESCRITA` queda en `Sin dato` (Germán).

## 3. `INC-CR-1` — Operación base + `RN-001` + `RN-005`

**Cubre:** `ESP-001`, `ESP-005`, `INV-001`, `INV-005`; `RF-014`, `RF-003`, `CA-00`, `CA-01`, `CA-05`; `CTL-005`, `CTL-001`.

### Caja negra

| Estímulo | Respuesta |
|---|---|
| `u` sin rol `ENFERMERIA` o sin sesión vigente | `403` / `401`, sin cambios, el 403 se audita (`RF-035`) |
| `d` no existe | `404`, sin cambios |
| `rx(d) ≠ VALIDADA` o `d ≠ DISPENSADA` | `422` `ESTADO_INVALIDO` con el estado encontrado; sin cambios; intento auditado (`BLOQUEADO`) |
| QR de otro paciente, inválido o ausente | `422` `QR_INVALIDO`; sin cambios; intento auditado (`BLOQUEADO`) |
| Prescripción `VALIDADA`, dosis `DISPENSADA`, QR exacto | `201`, dosis `ADMINISTRADA`, registro con `u`, `t` y `doseMg` de la dosis |
| Segunda orden sobre una dosis ya administrada (una tras otra) | Rechazada por `RN-001` (`409`, `H-02`) |

Fuera del incremento: alergia, dosis máxima, concurrencia y atomicidad. Un `INC-CR-1` solo **no es apto para uso clínico**; es una unidad de certificación.

### Caja de estado

Estado retenido: `rx.status`, `d.status`, `Adm`, `AuditLog`, `qr(p)` (inmutable en v1, `H-10`).

| Estado | Estímulo | Estado siguiente | Respuesta |
|---|---|---|---|
| `rx = VALIDADA`, `d = DISPENSADA` | `S` con `q = qr(pac(d))` | `d = ADMINISTRADA`, `Adm ∪ {a}`, `+1 AuditLog (EXITO)`; `rx = COMPLETADA` si ya no quedan dosis pendientes | `201` |
| cualquiera con `¬PRE-001` | `S` | igual, `+1 AuditLog (BLOQUEADO)` | `422` |
| `PRE-001` y `q ≠ qr(pac(d))` | `S` | igual, `+1 AuditLog (BLOQUEADO)` | `422` |

### Caja clara (diseño esperado)

| Paso | Qué hace | Condición al terminar | Pregunta de verificación |
|---|---|---|---|
| 1 | Autentica y comprueba rol (`P0`) | Solo `ENFERMERIA` activa continúa | ¿El guardián de rol corre en el servidor antes de cualquier lectura de datos clínicos? |
| 2 | Abre transacción y bloquea la fila de `d` | Nadie más cambia `d` hasta el fin | ¿El bloqueo se toma antes de leer `status`? |
| 3 | Lee `d`, `rx(d)`, `pac(d)` | Valores coherentes con un solo instante | ¿Se leen dentro de la misma transacción que el bloqueo? |
| 4 | Verifica `RN-001` (`PRE-001`) | `PRE-001` verdadera, o sale al paso R | ¿Todo estado distinto de `VALIDADA`/`DISPENSADA` termina en rechazo? |
| 5 | Verifica `RN-005` (`PRE-005`) | `q = qr(pac(d))` exacta, o sale al paso R | ¿Se compara con igualdad estricta y el valor ausente cuenta como fallo? |
| 6 | Inserta log `EXITO`, inserta `a`, pasa `d` a `ADMINISTRADA`, completa `rx` si procede | `Q_ok` | ¿`a.audit_log_id` apunta al log insertado antes que `a`? |
| 7 | `COMMIT` y devuelve `201` | Estado confirmado | ¿La respuesta se arma solo después del `COMMIT`? |
| R | `ROLLBACK`; en transacción aparte inserta log `BLOQUEADO`; responde | `Q_rech` | ¿El rechazo no deja cambios en `d`, `Adm` ni stock? |

Decisión propuesta (`H-15`): para que `a.audit_log_id NOT NULL` pueda cumplirse, el log `EXITO` ya se inserta en `INC-CR-1`; lo que se certifica después, en `INC-CR-3`, es su atomicidad y el rollback ante fallo de auditoría.

## 4. `INC-CR-2` — `RN-002` (alergia) + `RN-003` (dosis máxima 24 h)

**Cubre:** `ESP-002`, `ESP-003`, `INV-002`, `INV-003`; `RF-007`, `RF-010`, `CA-02`, `CA-03`; `CTL-003`, `CTL-004`. Acumula `INC-CR-1`.

### Caja negra

| Estímulo (con `INC-CR-1` ya superado) | Respuesta |
|---|---|
| `ing(d) ∈ Alg(pac(d))`, aunque la alergia se registró después de validar | `422` `ALERGIA`, muestra la alergia; sin cambios; auditado (`BLOQUEADO`) |
| `acum + dosis(d) > maxDia(med(d))` | `422` `DOSIS_MAXIMA`, muestra acumulado y máximo; sin cambios; auditado |
| `acum + dosis(d) = maxDia(med(d))` | `201` (igualar está permitido) |
| Sin alergia y dentro del máximo | `201` |

### Caja de estado

Estado nuevo retenido: `Alg(p)` (conjunto de principios activos normalizados) y el historial `Adm` visto por ventana `(t − 24 h, t]` por `(paciente, principio activo)`.

| Estado | Estímulo | Estado siguiente | Respuesta |
|---|---|---|---|
| `PRE-001`, `PRE-005`, `ing ∈ Alg` | `S` | igual, `+1 AuditLog (BLOQUEADO)` | `422` `ALERGIA` |
| `PRE-001`, `PRE-005`, `ing ∉ Alg`, `acum + dosis > maxDia` | `S` | igual, `+1 AuditLog (BLOQUEADO)` | `422` `DOSIS_MAXIMA` |
| todas las `PRE` hasta `PRE-003` verdaderas | `S` | `acum' = acum + dosis(d)` | `201` |

### Caja clara (diseño esperado)

| Paso | Qué hace | Condición al terminar | Pregunta de verificación |
|---|---|---|---|
| 5b | Compara `ing(d)` normalizado con `Alg(pac(d))` dentro de la transacción | `PRE-002` verdadera, o rechazo | ¿La consulta se hace al confirmar y no se reutiliza la de la validación (`PN-03`)? |
| 5c | Suma `dose_mg` de `Adm` del paciente y principio activo en `(t − 24 h, t]`, con `t` del servidor, y suma `dosis(d)` | `acum + dosis(d) ≤ maxDia` | ¿La suma cruza todas las prescripciones del mismo principio activo y usa el máximo definido en `H-05`? |
| 5d | Bloquea por `(paciente, principio activo)` antes de 5c | Ninguna otra administración del mismo par corre entre 5c y el `COMMIT` | ¿Dos dosis distintas del mismo par se serializan? |

El paso 5d depende de la decisión sobre `H-01` (crítica). **Mientras no se decida, `INV-003` no puede darse por verificable bajo concurrencia**, y `INC-CR-2` no debe pasar a verificación sin esa decisión (Germán y Neyls).

## 5. `INC-CR-3` — `RN-004` (unicidad/concurrencia) + `RN-006` (auditoría atómica) + `RNF-015` (bloqueo sin conexión)

**Cubre:** `ESP-004`, `ESP-006`, `INV-004`, `INV-006`; `RF-014`, `RF-020`, `RF-021`, `RNF-003`, `RNF-013`, `RNF-015`, `CA-04`, `CA-06`; `CTL-002`, `CTL-011`, `CTL-015`. Acumula `INC-CR-1` e `INC-CR-2`.

### Caja negra

| Estímulo | Respuesta |
|---|---|
| Dos o más solicitudes simultáneas sobre la misma `d` | Una sola `201`; las demás `409` `YA_ADMINISTRADA`, auditadas (`CA-04`) |
| Reintento tras timeout o caída, con la primera ya confirmada | `409` `YA_ADMINISTRADA`; un solo registro (`H-08`) |
| Fallo al escribir la auditoría | Sin registro, `d` sigue `DISPENSADA`, error informado (`CA-06`) |
| Caída de API o BD a mitad de la operación | Tras reiniciar, lo confirmado persiste y no hay registros parciales (`RNF-013`) |
| Móvil sin conexión: el usuario pulsa confirmar | El botón está bloqueado; no se envía ningún estímulo al servidor (`RNF-015`) |

### Caja de estado

Estado nuevo: `|adm(d)|` y su equivalencia con `d.status` (`INV-004`); la relación `a ↔ l` en `AuditLog` (`INV-006`); y, **en el cliente móvil**, `conexion ∈ {EN_LINEA, SIN_CONEXION}` y `lastSyncedAt`.

| Estado | Estímulo | Estado siguiente | Respuesta |
|---|---|---|---|
| `d = DISPENSADA`, `PRE-001` a `PRE-005` | `S` y `S'` concurrentes | una sola administración; la perdedora ve `ADMINISTRADA` | `201` y `409` |
| `d = DISPENSADA`, auditoría no escribible | `S` | sin cambios (`ROLLBACK`) | error `AUDITORIA_NO_ESCRITA` |
| cliente `EN_LINEA` | pérdida de conexión | `SIN_CONEXION`; lista en solo lectura con antigüedad visible; confirmar bloqueado | — |
| cliente `SIN_CONEXION` | conexión recuperada | `EN_LINEA`, tras refrescar la lista desde la API se habilita confirmar | — |

### Caja clara (diseño esperado)

| Paso | Qué hace | Condición al terminar | Pregunta de verificación |
|---|---|---|---|
| 2 | Bloquea `d` con `SELECT … FOR UPDATE` (mecanismo principal, `H-14`) | Una sola transacción activa sobre `d` | ¿La segunda espera al `COMMIT` de la primera y entonces ve `ADMINISTRADA`? |
| 6a | Inserta log `EXITO`, `a` y cambia `d` en una sola `$transaction` | Todo o nada | ¿Un fallo en cualquiera de los tres inserts deshace los demás? |
| 6b | `UNIQUE (scheduled_dose_id)` actúa como respaldo | Si el bloqueo falla, el segundo insert se rechaza | ¿El conflicto de unicidad se traduce a `409` y no a un error genérico? |
| R2 | Rechazo por `YA_ADMINISTRADA` se audita en transacción aparte | `Q_rech` | ¿El rechazo no toca `Adm`? |
| C1 | Cliente móvil: al perder conexión muestra banner, mantiene solo lectura y bloquea confirmar | Confirmar imposible sin conexión | ¿Ninguna ruta de la interfaz permite enviar la confirmación con `SIN_CONEXION`? |
| C2 | Al reconectar refresca la lista antes de habilitar confirmar | Datos vigentes antes de volver a confirmar | ¿El botón sigue bloqueado hasta terminar el refresco? |

`RNF-015` solo se puede garantizar en el cliente (`H-13`): el servidor no puede saber que el móvil estaba sin conexión. La verificación de C1 y C2 es sobre la app, no sobre la especificación del servidor.

## 6. Tabla de seguimiento: Incremento → Especificación → Diseño → Verificación → Certificación

| Incremento | Alcance | Especificación (Juan) | Diseño (Germán) | Verificación (Neyls) | Certificación (Terry) | Etiqueta |
|---|---|---|---|---|---|---|
| `INC-CR-1` | Operación base, `RN-001`, `RN-005` | Borrador `v1` (§3) | Pendiente | Pendiente | Pendiente | `inc-1` |
| `INC-CR-2` | `RN-002`, `RN-003` | Borrador `v1` (§4); bloqueada por `H-01` | Pendiente | Pendiente | Pendiente | `inc-2` |
| `INC-CR-3` | `RN-004`, `RN-006`, `RNF-015` | Borrador `v1` (§5) | Pendiente | Pendiente | Pendiente | `inc-3` |

Evidencias de cada celda: `Sin dato`; prevista `EVI-MOD-NNN` (verificación formal) y `EVI-PRU-NNN` (pruebas), numeradas por Terry.

Cada incremento se acumula sobre el anterior y no se pasa al siguiente sin la verificación y certificación del previo. Los criterios de certificación (perfil de uso, probabilidades por operación, nivel exigido) están en `Sin dato`: los define Terry.

## 7. Hallazgos propios de este expediente

| Etiqueta | Tipo | Hallazgo | Propuesta | Decide |
|---|---|---|---|---|
| `H-15` | A | `INC-CR-1` no puede crear una administración sin log (`audit_log_id NOT NULL`), pero `RN-006` se asigna a `INC-CR-3` | El log `EXITO` se inserta desde `INC-CR-1`; `INC-CR-3` certifica la atomicidad y el rollback | Juan, Terry |
| `H-16` | A | `omit` (`RF-015`) y `GET /doses/pending` (`RF-024`) están en el directorio del módulo pero no en `INC-CR-1` a `INC-CR-3` | Tratarlos con detección-corrección; si Terry los quiere bajo Cleanroom, abrir un incremento nuevo | Terry |
| `H-17` | **I** | `AGENTS.md` regla 4 exige prueba unitaria para toda regla de negocio; en Cleanroom puro el desarrollador no prueba su código | Las pruebas unitarias de `RN-001` a `RN-006` las escribe Verificación o Certificación a partir de `ESP`, y se ejecutan después de verificar | Terry |
| `H-18` | A | El código HTTP de `AUDITORIA_NO_ESCRITA` no está en `openapi.yaml` y el contrato tampoco lista `5xx` para el endpoint | Definirlo en el contrato antes de diseñar `INC-CR-3` | Germán |

## 8. Qué no se pudo verificar

- No hay código, diseño, modelo Alloy ni pruebas: nada de este expediente se comprobó contra una implementación; toda `Evidencia` es `Sin dato`.
- No se pudo contrastar la especificación con el modelo de Neyls (no existe): la regla §12 del enunciado no se puede dar por cumplida.
- No existe criterio de certificación ni perfil de uso (Terry).
- `H-01` sigue abierta y bloquea la verificación de `INV-003` bajo concurrencia.
