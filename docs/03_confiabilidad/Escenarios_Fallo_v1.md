# Escenarios de fallo y análisis de confiabilidad — SAMed

ID: `CI-301` · Versión: `v1` · Fecha: `2026-12-15` · Responsable: `Germán` · Estado: `Propuesto` · Datos 100 % sintéticos

Fuentes: `docs/01_sistema/Arquitectura_v1.md` (`CI-104`), `docs/01_sistema/Modelo_Datos_v1.md` (`CI-105`), `docs/01_sistema/Requisitos_v1.md`, `docs/01_sistema/Procesos_v1.md`, `docs/10_metricas/Catalogo_Metricas_v0.md` (`CI-901`), `docs/07_configuracion/Convencion_IDs.md`, `infra/docker-compose.yml` (`CI-607`).

> **Regla de integridad de datos:** Este documento corresponde a la fase de especificación y diseño de confiabilidad. **No contiene valores medidos inventados**: toda frecuencia observada, tiempo de recuperación real y resultado de métrica permanece explícitamente en **`Sin dato`** hasta su obtención mediante inyección controlada sobre las líneas base `v1.0.0` y `v1.1.0`.

---

## 1. Alcance y contexto de confiabilidad

El proceso crítico de SAMed es **`PN-05` (Administración de dosis)**, respaldado por los procesos previos de validación farmacéutica (`PN-03`) y dispensación (`PN-04`). Un fallo no controlado durante `PN-05` puede producir dos consecuencias críticas:

1. **Inconsistencia clínica o pérdida de trazabilidad:** dosis administrada físicamente al paciente cuya confirmación no llega a persistirse en PostgreSQL o queda sin registro inmutable en `audit_logs` (`RN-006`, riesgo abierto identificado en `Procesos_v1.md` §PN-05).
2. **Doble administración o violación de reglas de seguridad clínica:** reintentos manuales o solicitudes concurrentes que intentan confirmar la misma dosis (`RN-004`) o eluden controles de alergia/dosis máxima (`RN-002`, `RN-003`).

Este documento identifica los escenarios de fallo **`FAL-001` a `FAL-008`**, sus riesgos de confiabilidad asociados (**`RSK-100` a `RSK-107`**, rango asignado a Germán), los procedimientos reproducibles de recuperación, los indicadores de confiabilidad (`MET-001` a `MET-004`) y los casos de prueba previstos (`TC-101` a `TC-108`). Los objetivos numéricos (`RNF-201` a `RNF-206`) y el protocolo operativo de inyección de fallos se detallan en el documento complementario `docs/03_confiabilidad/Plan_Inyeccion_Fallos_v1.md`.

---

## 2. Matriz maestra de escenarios de fallo (`FAL-001` a `FAL-008`)

Estructura obligatoria: **Fallo → Frecuencia → Impacto → Recuperación → Indicador**.

| ID Fallo | ID Riesgo | Componente | Descripción del fallo | Frecuencia esperada | Impacto clínico / operativo | Recuperación (resumen; ver §3 para pasos) | Indicador(es) | Caso de prueba |
|---|---|---|---|---|---|---|---|---|
| `FAL-001` | `RSK-100` | PostgreSQL 16 (`samed-postgres`) | Caída abrupta o detención inesperada del contenedor de base de datos durante operación normal o a mitad de una transacción de `PN-05` / `PN-04`. | `Sin dato` — se obtiene por inyección controlada en `v1.0.0` (`n = 3` repeticiones con `docker stop samed-postgres`). | **Crítico.** Interrupción total de `PN-01`..`PN-06`. Transacciones en vuelo ejecutan `ROLLBACK` automático (`RF-020`). Riesgo operativo de que Enfermería haya administrado físicamente la dosis sin confirmación persistida hasta restablecer el servicio (`RNF-013`). | Reiniciar `samed-postgres`, verificar `pg_isready` y `GET /health` (`200 OK`), comprobar reconexión de Prisma, auditar estado de dosis en vuelo y reintentar de forma segura sin duplicar (`RN-004`). | `MET-001`, `MET-002`, `MET-003`, `MET-004` | `TC-101` |
| `FAL-002` | `RSK-101` | API REST NestJS (`apps/api` / `samed-api`) | Caída del proceso Node.js, reinicio inesperado por excepción no controlada o agotamiento de memoria durante `PN-05`. | `Sin dato` — se obtiene por inyección controlada en `v1.0.0` (`n = 3` repeticiones mediante detención/reinicio del proceso o contenedor API). | **Crítico.** Pérdida temporal de acceso desde Web y Móvil Android. Si la caída ocurre antes del `COMMIT`, la dosis queda `DISPENSADA`; si ocurre después del `COMMIT` pero antes de enviar la respuesta HTTP, el cliente desconoce el resultado y podría reintentar (`RN-004`). | Reiniciar proceso/contenedor API, validar `GET /health` (`200 OK`), refrescar estado de `PN-05` en cliente y permitir reintento seguro controlado por `UNIQUE(scheduled_dose_id)` (`409 Conflict` si ya se confirmó). | `MET-001`, `MET-002`, `MET-003`, `MET-004` | `TC-102` |
| `FAL-003` | `RSK-102` | Servicio externo de interacciones (`interactions-client`) | Caída total, error HTTP `5xx` o *timeout* (`> 3 s`, `INTERACTIONS_TIMEOUT_MS`) del servicio externo consultado en `PN-03` (`RF-028`). | `Sin dato` — se obtiene por inyección controlada en `v1.0.0` (`n = 3` repeticiones deteniendo el mock o inyectando latencia `> 3000 ms`). | **Alto.** Sin degradación controlada bloquearía la validación farmacéutica (`PN-03`) y retrasaría la dispensación (`PN-04`) y administración (`PN-05`). Con degradación segura (`RF-029`), la operación continúa bajo responsabilidad clínica explícita. | `interactions-client` corta a los `3000 ms` y retorna `UNAVAILABLE`; la UI muestra **"interacciones no verificadas"**, exige `manualInteractionReviewConfirmed: true` con nota y audita la validación manual en `audit_logs`; al volver el servicio externo, se restablece consulta automática. | `MET-001`, `MET-003` | `TC-103` |
| `FAL-004` | `RSK-103` | App móvil Android (Expo) / red Wi-Fi o datos en sala | Pérdida de conectividad Wi-Fi/datos móviles durante la consulta o confirmación de `PN-05` junto a la cama del paciente (`RNF-015`). | `Sin dato` — se obtiene por inyección controlada en `v1.0.0` (desconexión de red / modo avión en dispositivo o emulador Android). | **Alto.** Impide confirmar en tiempo real desde móvil. Si permitiera confirmar offline sin control, podría violar `RN-003` (dosis máxima 24 h) o `RN-004` (doble administración desde otro terminal). | La app detecta estado offline, muestra banner con `lastSyncedAt`, mantiene caché en **solo lectura** y **bloquea** el botón de confirmar (`RNF-015`). Al volver la red, refresca `GET /doses/pending` desde la API antes de habilitar confirmación (o se usa terminal Web de respaldo). | `MET-001`, `MET-003` | `TC-104` |
| `FAL-005` | `RSK-104` | Módulo `audit` / tabla `audit_logs` en PostgreSQL | Fallo de escritura en `audit_logs` a mitad de la transacción de `PN-05` (restricción, error de BD o fallo inyectado en el servicio de auditoría). | `Sin dato` — se obtiene por inyección controlada en `v1.0.0` (`n = 3` repeticiones forzando error de inserción en `audit_logs` dentro de `PN-05`). | **Crítico.** Violación potencial de `RN-006` (administración sin rastro de auditoría). Si no existe rollback atómico (`RF-020`), quedarían datos clínicos inconsistentes y sin trazabilidad legal/académica (`CA-06`). | `prisma.$transaction` revierte completamente la operación (`ROLLBACK`): `scheduled_doses.status` permanece `DISPENSADA` y no se crea fila en `dose_administrations`. `AllExceptionsFilter` retorna `ErrorResponse` con `errorId` (`RF-019`); se corrige la causa en BD/servicio y se repite `PN-05`. | `MET-001`, `MET-003` | `TC-105` |
| `FAL-006` | `RSK-105` | Módulo `administrations` (`PN-05`) + PostgreSQL (`scheduled_doses` / `dose_administrations`) | Solicitudes concurrentes simultáneas sobre la misma dosis programada (doble toque en móvil, dos enfermeras simultáneas o reintento de red tras timeout). | `Sin dato` — se obtiene por inyección controlada en `v1.0.0` (ráfaga concurrente de `>= 2` peticiones simultáneas sobre el mismo `doseId`). | **Crítico.** Riesgo de doble administración registrada (`RN-004`) e inconsistencia en el cálculo acumulado de 24 h (`RN-003`) y métricas del tablero (`RF-025`). | `SELECT ... FOR UPDATE` sobre `scheduled_doses` serializa la transacción y `UNIQUE(scheduled_dose_id)` en `dose_administrations` bloquea cualquier duplicado físico. La primera petición confirma (`201`/`200`); las concurrentes reciben `409 Conflict` ("dosis ya administrada") y quedan auditadas (`CA-04`, `RNF-003`). | `MET-001`, `MET-003`, `MET-005` | `TC-106` |
| `FAL-007` | `RSK-106` | Host / servidor de contenedores (disco y logs JSON) | Agotamiento de espacio en disco o saturación de logs del servidor / volumen `samed_pgdata` que impide escribir WAL de PostgreSQL o logs de la API. | `Sin dato` — se obtiene por verificación controlada en `v1.0.0` (evaluación de cuota/rotación de logs y alerta de espacio libre). | **Alto.** PostgreSQL entra en fallo de escritura (`ENOSPC`), deteniendo transacciones de `PN-03`..`PN-05` y escritura en `audit_logs`, con riesgo de degradación prolongada de disponibilidad. | Activar rotación y retención de logs (driver `json-file` con `max-size`/`max-file`), liberar espacio archivando logs antiguos fuera del volumen crítico, verificar salud de PostgreSQL (`pg_isready` + `GET /health`) y reanudar operaciones. | `MET-001`, `MET-002`, `MET-003`, `MET-004` | `TC-107` |
| `FAL-008` | `RSK-107` | PostgreSQL 16 (`samed_pgdata`) y respaldos (`pg_dump`) | Corrupción lógica de tablas críticas o pérdida accidental de datos que hace inviable continuar sobre el estado actual y exige restauración de respaldo. | `Sin dato` — se obtiene por simulacro controlado en `v1.0.0` (respaldo con `pg_dump`, daño controlado en BD de pruebas y restauración con `pg_restore`). | **Crítico.** Pérdida potencial de registros de pacientes, prescripciones, stock y bitácora `audit_logs`, comprometiendo la integridad histórica y la continuidad de `PN-05`. | Detener escrituras en la API, crear respaldo forense del estado dañado, recrear/limpiar esquema de destino, restaurar último respaldo válido con `pg_restore`/`psql`, verificar conteos e integridad referencial (`RN-001`..`RN-006`) y levantar la API validando `GET /health`. | `MET-001`, `MET-003` | `TC-108` |

---

## 3. Procedimientos detallados de recuperación paso a paso

Cada procedimiento está diseñado para ejecutarse de forma reproducible sobre `infra/docker-compose.yml` (`CI-607`) y dejar evidencia verificable de timestamps (`t_inicio_fallo`, `t_recuperacion`) para el cálculo de `MET-001` a `MET-004`.

### 3.1 `FAL-001` / `RSK-100` — Caída abrupta de PostgreSQL (`samed-postgres`)
1. **Detección:** El monitor de salud detecta `GET /health` distinto de `200 OK` (esperado `503 Service Unavailable`) o fallo en `docker inspect samed-postgres`. Registrar `t_inicio_fallo` en UTC.
2. **Contención:** La API rechaza nuevas escrituras devolviendo `ErrorResponse` con `errorId` sin exponer trazas ni detalles SQL (`RF-019`). Las transacciones abiertas en PostgreSQL quedan revertidas automáticamente por el motor (`RF-020`).
3. **Recuperación del contenedor:** Ejecutar `docker start samed-postgres` (o `docker compose -f infra/docker-compose.yml --env-file .env up -d postgres`).
4. **Verificación de BD:** Confirmar `docker exec samed-postgres pg_isready -U samed -d samed` con salida exitosa (`accepting connections`).
5. **Verificación de servicio:** Confirmar que `GET /health` responde `200 OK` con componente `database: up`. Registrar `t_recuperacion` en UTC.
6. **Validación de integridad (`RNF-013`, `RNF-205`):** Consultar en `scheduled_doses`, `dose_administrations` y `audit_logs` que toda transacción confirmada antes del fallo persiste íntegra, que ninguna transacción incompleta dejó cambios parciales y que el reintento de una dosis ya confirmada retorna `409 Conflict`.

### 3.2 `FAL-002` / `RSK-101` — Caída o reinicio inesperado de la API NestJS
1. **Detección:** El sondeo `GET /health` falla por conexión rechazada (`ECONNREFUSED`) o timeout. Registrar `t_inicio_fallo` en UTC.
2. **Contención:** Los clientes Web y Móvil informan indisponibilidad temporal sin marcar la dosis como administrada localmente (`RNF-015`).
3. **Recuperación del servicio:** Reiniciar el contenedor (`docker start samed-api` / `docker restart samed-api`) o relanzar el proceso de la API NestJS.
4. **Verificación de servicio:** Confirmar `GET /health` responde `200 OK` y que las rutas protegidas validan JWT/RBAC normalmente (`RF-001`, `RF-003`). Registrar `t_recuperacion` en UTC.
5. **Reconciliación en cliente (`RN-004`, `RNF-013`):** Enfermería refresca `GET /doses/pending`. Si la dosis ya figura como `ADMINISTRADA`, no se repite; si reintenta una petición previa cuyo `COMMIT` sí ocurrió, el servidor responde `409 Conflict` sin duplicar registros.

### 3.3 `FAL-003` / `RSK-102` — Caída o timeout (> 3 s) del servicio externo de interacciones (`PN-03`, `RF-029`)
1. **Detección:** Durante `PN-03`, `interactions-client` recibe error de red, HTTP `5xx` o supera `INTERACTIONS_TIMEOUT_MS` (`3000 ms`). Registrar evento en log JSON estructurado y `t_inicio_fallo`.
2. **Degradación controlada (`RF-029`, `RNF-206`):** En `<= 3.5 s` totales, la API devuelve estado `UNAVAILABLE` para interacciones; la interfaz Web muestra el aviso explícito **"interacciones no verificadas"**.
3. **Continuidad clínica segura:** Si el Farmacéutico decide continuar, debe marcar explícitamente `manualInteractionReviewConfirmed: true` (con justificación opcional). La API valida el campo, completa la validación de `PN-03` y guarda la bandera `interactions_checked = false`, `manual_review_confirmed = true` junto con el evento en `audit_logs`.
4. **Restauración normal:** Cuando el servicio externo vuelve a responder `200 OK` dentro de `3000 ms`, las siguientes validaciones de `PN-03` reanudan la verificación automática sin requerir reinicio de la API. Registrar `t_recuperacion`.

### 3.4 `FAL-004` / `RSK-103` — Pérdida de conectividad Wi-Fi/datos en app móvil Android durante `PN-05` (`RNF-015`)
1. **Detección:** El listener de conectividad en `apps/mobile` (Expo) detecta pérdida de red o fallo de comunicación con la API.
2. **Contención local (`RNF-015`):** La aplicación muestra un banner visible indicando estado sin conexión y la marca temporal `lastSyncedAt` de la última sincronización, permite únicamente **consulta en solo lectura** y **deshabilita/bloquea** el botón de confirmar administración u omisión.
3. **Alternativa operativa inmediata:** Si la administración no puede esperar al restablecimiento del Wi-Fi en sala, Enfermería utiliza una estación Web conectada a la red local para ejecutar `PN-05`.
4. **Recuperación en móvil:** Al recuperar conectividad, la app solicita automáticamente `GET /doses/pending`, actualiza la vista con el estado real del servidor (evitando confirmar dosis ya administradas desde Web) y vuelve a habilitar el botón de confirmación.

### 3.5 `FAL-005` / `RSK-104` — Fallo de escritura en `audit_logs` a mitad de una transacción de `PN-05` (`CA-06`, `RF-020`, `RN-006`)
1. **Detección:** La inserción en `audit_logs` dentro de `prisma.$transaction` lanza una excepción; el logger estructurado registra el evento con `errorId` y `component: "audit"`. Registrar `t_inicio_fallo`.
2. **Reversión automática (`RF-020`, `RN-006`):** Prisma/PostgreSQL ejecutan `ROLLBACK` íntegro de la transacción. No se inserta fila en `dose_administrations` y `scheduled_doses.status` permanece `DISPENSADA`.
3. **Respuesta controlada (`RF-019`):** `AllExceptionsFilter` responde `500 Internal Server Error` con formato estándar `ErrorResponse` (`errorId`, mensaje genérico sin trazas SQL).
4. **Resolución y reintento:** El operador técnico corrige la falla subyacente en BD/permisos/servicio de auditoría, valida `GET /health`, confirma que `audit_logs` acepta inserciones y solicita a Enfermería repetir `PN-05` sobre la dosis que permaneció `DISPENSADA`. Registrar `t_recuperacion`.

### 3.6 `FAL-006` / `RSK-105` — Solicitudes concurrentes simultáneas sobre la misma dosis (`RN-004`, `RNF-003`)
1. **Detección:** Dos o más peticiones `POST /doses/{doseId}/administer` llegan simultáneamente para el mismo `scheduled_dose_id`.
2. **Contención automática en servidor:** La transacción ejecuta `SELECT ... FROM scheduled_doses WHERE id = $1 FOR UPDATE`. La primera transacción verifica `status = 'DISPENSADA'`, inserta en `dose_administrations` y `audit_logs`, actualiza a `ADMINISTRADA` y hace `COMMIT`.
3. **Resolución del conflicto:** La segunda transacción adquiere el bloqueo después del `COMMIT` anterior, detecta `status = 'ADMINISTRADA'` (y como segunda línea de defensa física existe `UNIQUE(scheduled_dose_id)` en PostgreSQL), rechaza con `409 Conflict` ("dosis ya administrada") y registra el intento bloqueado en `audit_logs` con `result = 'BLOQUEADO'` (`CA-04`).
4. **Recuperación:** No requiere intervención manual; el cliente que recibió `409 Conflict` refresca la lista de dosis pendientes para reflejar el estado `ADMINISTRADA`.

### 3.7 `FAL-007` / `RSK-106` — Agotamiento de espacio en disco o saturación de logs del servidor
1. **Detección:** Monitoreo de disco del host detecta uso crítico (`>= 85 %` alerta preventiva, `>= 95 %` incidente) o PostgreSQL/API registran errores de escritura (`ENOSPC`). Registrar `t_inicio_fallo`.
2. **Contención:** Verificar volumen afectado (`docker system df`, tamaño de logs de contenedores y volumen `samed_pgdata`). Evitar borrar archivos dentro de `/var/lib/postgresql/data`.
3. **Recuperación:**
   - Archivar o depurar logs antiguos rotados fuera del volumen crítico.
   - Confirmar configuración de rotación de logs en Docker (`max-size: "10m"`, `max-file: "5"`).
   - Verificar que PostgreSQL siga activo o reiniciarlo con `docker start samed-postgres`.
   - Confirmar `GET /health` = `200 OK` y probar una escritura de verificación en entorno de pruebas. Registrar `t_recuperacion`.

### 3.8 `FAL-008` / `RSK-107` — Corrupción lógica o pérdida accidental de datos (`pg_dump` / `pg_restore`)
1. **Detección:** Se detecta inconsistencia masiva, borrado accidental o fallo de integridad referencial en tablas críticas. Registrar `t_inicio_fallo`.
2. **Contención:** Detener la API (`docker stop samed-api` o detener proceso Node) para impedir nuevas escrituras sobre el estado corrupto.
3. **Respaldo forense previo:** Exportar copia del estado actual antes de sobrescribir (`docker exec samed-postgres pg_dump -U samed -Fc samed > backup_forense_AAAA-MM-DD.dump`).
4. **Restauración controlada:**
   - Recrear la base de datos destino o limpiar el esquema de prueba.
   - Ejecutar `docker exec -i samed-postgres pg_restore -U samed -d samed --clean --if-exists < backup_valido.dump` (o `psql` si el respaldo es SQL plano).
5. **Verificación post-restauración:** Ejecutar consultas de comprobación de conteos en `patients`, `prescriptions`, `scheduled_doses`, `dose_administrations` y `audit_logs`, validar restricciones `UNIQUE`/`CHECK`/`FK`, levantar la API y comprobar `GET /health` = `200 OK`. Registrar `t_recuperacion`.

---

## 4. Fórmulas explícitas de confiabilidad

Estas fórmulas se alinean con `docs/10_metricas/Catalogo_Metricas_v0.md` (`CI-901`) y serán implementadas por el script de métricas `CI-704` a partir de los logs capturados durante la inyección controlada de fallos.

| Indicador | ID Métrica | Fórmula explícita | Unidad | Definición de variables |
|---|---|---|---|---|
| **MTTF** *(Mean Time To Failure)* | `MET-002` | `MTTF = (Σ T_operativo_i) / n_fallos` | `min` | `T_operativo_i`: tiempo operativo continuo (en minutos) previo al fallo `i`; `n_fallos`: número total de fallos observados/inyectados en la serie evaluada (`n_fallos >= 1`). |
| **MTTR** *(Mean Time To Repair / Recover)* | `MET-003` | `MTTR = (Σ (t_recuperacion_i - t_inicio_fallo_i)) / n_fallos` | `min` (captura en `s`, reportado en `min`) | `t_inicio_fallo_i`: marca UTC del primer fallo detectado/inyectado; `t_recuperacion_i`: marca UTC en que `GET /health` vuelve a responder `200 OK` y `PN-05` queda operativo. |
| **MTBF** *(Mean Time Between Failures)* | `MET-004` | `MTBF = MTTF + MTTR` | `min` | Suma de `MET-002` y `MET-003`. Se reporta siempre junto con `MET-001`, nunca como indicador aislado. |
| **Disponibilidad (`A`)** | `MET-001` | `A = (T_operativo / T_total) × 100` *(equivalente a `A = (MTTF / (MTTF + MTTR)) × 100`)* | `%` | `T_operativo = T_total - Σ T_caida_i` dentro de la ventana de medición controlada (`T_total = 60 min = 3600 s`). |

---

## 5. Registro de resultados de confiabilidad (sin datos inventados)

> Todos los valores permanecen en **`Sin dato`** hasta ejecutar el protocolo de `Plan_Inyeccion_Fallos_v1.md` sobre `v1.0.0` (antes de `RFC-001`) y `v1.1.0` (después de `RFC-001`).

| ID Métrica | Indicador | Objetivo (`Plan_Inyeccion_Fallos_v1.md`) | Resultado `v1.0.0` | Resultado `v1.1.0` | Variación | Evidencia (`EVI-CNF` / `EVI-MET`) |
|---|---|---|---|---|---|---|
| `MET-001` | Disponibilidad del proceso crítico (`PN-05`) | `>= 98.0 %` (`RNF-201`) | `Sin dato` | `Sin dato` | `Sin dato` | `Sin dato` |
| `MET-002` | `MTTF` | `>= 60 min` en operación nominal (`RNF-203`) | `Sin dato` | `Sin dato` | `Sin dato` | `Sin dato` |
| `MET-003` | `MTTR` | `<= 1 min` / `60 s` (`RNF-202`) | `Sin dato` | `Sin dato` | `Sin dato` | `Sin dato` |
| `MET-004` | `MTBF` | `>= 61 min` proyectado (`RNF-203`) | `Sin dato` | `Sin dato` | `Sin dato` | `Sin dato` |

### Resultados por escenario de fallo (`FAL-001` a `FAL-008`)

| Escenario | Riesgo | Caso de prueba | Repeticiones (`n`) | `MTTR` medido `v1.0.0` | Pérdida / duplicación `v1.0.0` | Veredicto `v1.0.0` | Evidencia |
|---|---|---|---|---|---|---|---|
| `FAL-001` | `RSK-100` | `TC-101` | `3` | `Sin dato` | `Sin dato` | `No ejecutado` | `Sin dato` |
| `FAL-002` | `RSK-101` | `TC-102` | `3` | `Sin dato` | `Sin dato` | `No ejecutado` | `Sin dato` |
| `FAL-003` | `RSK-102` | `TC-103` | `3` | `Sin dato` | `Sin dato` | `No ejecutado` | `Sin dato` |
| `FAL-004` | `RSK-103` | `TC-104` | `1` (móvil) | `Sin dato` | `Sin dato` | `No ejecutado` | `Sin dato` |
| `FAL-005` | `RSK-104` | `TC-105` | `3` | `Sin dato` | `Sin dato` | `No ejecutado` | `Sin dato` |
| `FAL-006` | `RSK-105` | `TC-106` | `3` | `Sin dato` | `Sin dato` | `No ejecutado` | `Sin dato` |
| `FAL-007` | `RSK-106` | `TC-107` | `1` (host) | `Sin dato` | `Sin dato` | `No ejecutado` | `Sin dato` |
| `FAL-008` | `RSK-107` | `TC-108` | `1` (simulacro) | `Sin dato` | `Sin dato` | `No ejecutado` | `Sin dato` |

---

## 6. Trazabilidad de confiabilidad

| Escenario (`FAL`) | Riesgo (`RSK`) | Requisitos cubiertos (`RF` / `RNF` / `RN`) | Indicadores (`MET`) | Caso de prueba (`TC`) |
|---|---|---|---|---|
| `FAL-001` | `RSK-100` | `RF-019`, `RF-020`, `RN-004`, `RNF-004`, `RNF-005`, `RNF-013`, `RNF-201`, `RNF-202`, `RNF-203`, `RNF-205` | `MET-001`, `MET-002`, `MET-003`, `MET-004` | `TC-101` |
| `FAL-002` | `RSK-101` | `RF-014`, `RF-019`, `RN-004`, `RNF-004`, `RNF-005`, `RNF-013`, `RNF-201`, `RNF-202`, `RNF-203`, `RNF-205` | `MET-001`, `MET-002`, `MET-003`, `MET-004` | `TC-102` |
| `FAL-003` | `RSK-102` | `RF-028`, `RF-029`, `RF-021`, `RNF-005`, `RNF-206` | `MET-001`, `MET-003` | `TC-103` |
| `FAL-004` | `RSK-103` | `RF-014`, `RF-015`, `RN-003`, `RN-004`, `RNF-013`, `RNF-015` | `MET-001`, `MET-003` | `TC-104` |
| `FAL-005` | `RSK-104` | `RF-019`, `RF-020`, `RF-021`, `RN-006`, `CA-06`, `RNF-003`, `RNF-205` | `MET-001`, `MET-003` | `TC-105` |
| `FAL-006` | `RSK-105` | `RF-014`, `RN-004`, `CA-04`, `RNF-003`, `RNF-006`, `RNF-204`, `RNF-205` | `MET-001`, `MET-003`, `MET-005` | `TC-106` |
| `FAL-007` | `RSK-106` | `RNF-004`, `RNF-005`, `RNF-201`, `RNF-202`, `RNF-203` | `MET-001`, `MET-002`, `MET-003`, `MET-004` | `TC-107` |
| `FAL-008` | `RSK-107` | `RN-001`..`RN-006`, `RNF-005`, `RNF-013`, `RNF-202`, `RNF-205` | `MET-001`, `MET-003` | `TC-108` |

---

## 7. Elementos no verificados y pendientes

- **Sin ejecución real todavía:** Ningún escenario `FAL-001` a `FAL-008` ha sido ejecutado aún porque la implementación de `apps/api`, `apps/mobile` y el servicio externo de interacciones no está construida en esta fase documental.
- **Servicio `api` comentado en `infra/docker-compose.yml`:** El bloque `api` (`samed-api`) figura comentado en `CI-607` hasta que exista `apps/api/Dockerfile`; mientras tanto, `FAL-002` se ejecutará deteniendo el proceso local de NestJS o habilitando el perfil `full`.
- **Rotación de logs en Docker:** La política `logging` (`max-size`/`max-file`) para `FAL-007` deberá incorporarse en `infra/docker-compose.yml` antes de congelar `v1.0.0`.
- **Aprobación en equipo:** El estado `Propuesto` pasará a `Vigente` tras la revisión del equipo y la incorporación de los umbrales en `Catalogo_Metricas_v1.md` y `Matriz_Maestra_v0.xlsx` (Terry).
