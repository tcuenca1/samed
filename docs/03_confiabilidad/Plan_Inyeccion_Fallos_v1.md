# Objetivos de confiabilidad/rendimiento y Plan de inyección de fallos — SAMed

ID: `CI-301` · Versión: `v1` · Fecha: `2026-12-15` · Responsable: `Germán` · Estado: `Propuesto` · Datos 100 % sintéticos

Fuentes: `docs/03_confiabilidad/Escenarios_Fallo_v1.md` (`CI-301`), `docs/01_sistema/Arquitectura_v1.md` (`CI-104`), `docs/01_sistema/Modelo_Datos_v1.md` (`CI-105`), `docs/01_sistema/Requisitos_v1.md`, `docs/10_metricas/Catalogo_Metricas_v0.md` (`CI-901`), `docs/07_configuracion/Convencion_IDs.md`, `infra/docker-compose.yml` (`CI-607`).

> **Regla de integridad de datos:** Este documento fija los **umbrales objetivo** (`RNF-201` a `RNF-206`) y el **protocolo reproducible** de inyección de fallos y pruebas de carga. Ninguna métrica ha sido medida todavía: todo valor observado permanece en **`Sin dato`** hasta la ejecución controlada sobre las versiones etiquetadas `v1.0.0` y `v1.1.0`.

---

## 1. Catálogo de requisitos no funcionales de confiabilidad y rendimiento (`RNF-201` a `RNF-206`)

Rango asignado a Germán según `Convencion_IDs.md` §2 (`RNF-201` a `RNF-299`). Estos requisitos concretan los umbrales cuantitativos que estaban en `Sin dato` dentro de `Requisitos_v1.md` (`RNF-004`, `RNF-005`, `RNF-006`, `RNF-013`) y `Catalogo_Metricas_v0.md` (`MET-001` a `MET-005`).

| ID | Categoría | El sistema debe… | Proceso / Regla | Prioridad | Cubre | Métrica(s) | Umbral objetivo | Criterio de aceptación |
|---|---|---|---|---|---|---|---|---|
| `RNF-201` | Disponibilidad | mantener operativo el proceso crítico `PN-05` (`POST /doses/{doseId}/administer` y `GET /health`) con una disponibilidad mínima de `98.0 %` durante la ventana controlada de medición | `PN-05` | Crítico | `RNF-004` | `MET-001` | `A >= 98.0 %` en ventana de medición controlada de `60 min` (`3600 s`) con fallos inyectados (`<= 72 s` de indisponibilidad acumulada en la ventana) | En `v1.0.0` y `v1.1.0`, el cálculo automático de `CI-704` sobre los logs de sondeo (`1 s`) arroja `A >= 98.0 %` con evidencia `EVI-CNF-NNN` y `EVI-MET-NNN`. |
| `RNF-202` | Recuperabilidad | recuperar el proceso `PN-05` en un tiempo medio de recuperación (`MTTR`) máximo de `1 min` (`60 s`) ante caída de la API NestJS (`FAL-002`) o de PostgreSQL (`FAL-001`) | `PN-05`, Transversal | Crítico | `RNF-005`, `RNF-013` | `MET-003` | `MTTR <= 1 min` (`60 s`) por evento de caída de API o PostgreSQL | Promedio de `n = 3` inyecciones controladas en `TC-101` y `TC-102` cumple `MTTR <= 60 s` medido desde `t_inicio_fallo` hasta `t_recuperacion` (`GET /health` = `200 OK`). |
| `RNF-203` | Confiabilidad operativa | operar con un tiempo medio entre fallos (`MTTF`) de al menos `60 min` en operación nominal sin inyecciones y un `MTBF` proyectado de al menos `61 min` | Transversal | Alto | `RNF-005` | `MET-002`, `MET-004` | `MTTF >= 60 min` (operación nominal) y `MTBF >= 61 min` proyectado | Los logs estructurados registran inicio, fin y componente de cada fallo; durante la corrida nominal sin inyección no se presentan fallos no planificados que bajen `MTTF` de `60 min`, y `MTBF = MTTF + MTTR >= 61 min`. |
| `RNF-204` | Rendimiento | responder a `POST /doses/{doseId}/administer` con latencia `p95 <= 500 ms`, `p99 <= 1000 ms` y tasa de error `< 1 %` bajo carga concurrente controlada con `k6` | `PN-05` | Alto | `RNF-006` | `MET-005` | `p95 <= 500 ms`, `p99 <= 1000 ms`, tasa de error `< 1 %` bajo `20 VUs` concurrentes durante `2 min` (`k6`, `CI-702`) | Ejecución reproducible de `k6` (`CI-702`) sobre `v1.0.0` y `v1.1.0` (tras `RFC-001` MFA) cumple los tres umbrales y adjunta salida JSON/resumen en `EVI-REN-NNN`. |
| `RNF-205` | Integridad tras recuperación | recuperar el estado del sistema tras el reinicio de la API o PostgreSQL sin pérdida de registros confirmados ni duplicación de administraciones | `PN-05`, `RN-004`, `RN-006` | Crítico | `RNF-003`, `RNF-013` | `MET-001`, `MET-003` | `0` registros confirmados perdidos y `0` dosis duplicadas | Tras `TC-101`, `TC-102`, `TC-105` y `TC-106`: conteo en `dose_administrations` y `audit_logs` coincide 1:1 con confirmaciones exitosas, reintentos devuelven `409 Conflict` y transacciones abortadas dejan `0` cambios parciales. |
| `RNF-206` | Degradación controlada | degradar de forma segura la consulta al servicio externo de interacciones en `PN-03` en un máximo de `3.5 s` exigiendo confirmación manual auditada cuando el servicio no responda | `PN-03`, `RF-029` | Crítico | `RF-029`, `RNF-005` | `MET-001`, `MET-003` | Tiempo de degradación `<= 3.5 s` (`INTERACTIONS_TIMEOUT_MS = 3000 ms` + `<= 500 ms` de manejo en API) con confirmación manual obligatoria y auditada | En `TC-103` (`n = 3`), con servicio externo caído o con latencia `> 3000 ms`, la API responde en `<= 3.5 s` con estado `UNAVAILABLE`, la UI muestra `"interacciones no verificadas"` y validar requiere `manualInteractionReviewConfirmed: true` registrado en `audit_logs`. |

### Nota sobre la relación entre ventana controlada (`RNF-201`), `MTTR` (`RNF-202`) y `MTTF`/`MTBF` (`RNF-203`)

- **Ventana de medición controlada (`RNF-201` / `MET-001`):** `60 minutos` (`3600 s`) con sondeo `GET /health` cada `1 s` (`3600` muestras). Para cumplir `A >= 98.0 %`, la indisponibilidad acumulada dentro de esa ventana debe ser `<= 72 s` (`1.2 min`).
- **Techo individual de recuperación (`RNF-202` / `MET-003`):** `MTTR <= 1 min` (`60 s`) establece el límite máximo tolerable para recuperar un incidente mayor (reinicio frío de PostgreSQL o API). En entorno Docker local (`infra/docker-compose.yml`), el arranque controlado de `samed-postgres` y `samed-api` permite satisfacer simultáneamente el techo individual (`<= 60 s`) y la disponibilidad de la ventana (`>= 98.0 %`), incluso tras incorporar MFA (`RFC-001` en `v1.1.0`).
- **Operación nominal (`RNF-203` / `MET-002`, `MET-004`):** `MTTF >= 60 min` y `MTBF >= 61 min` evalúan la estabilidad sin fallos inyectados artificialmente, separando así la estabilidad intrínseca del software de las caídas provocadas deliberadamente en las pruebas de inyección.

---

## 2. Resumen de umbrales propuestos para `Catalogo_Metricas_v1.md` (`MET-001` a `MET-005`)

Tabla consolidada para que el responsable de Gestión de Configuración (`Terry`) actualice `Catalogo_Metricas_v1.md` (`CI-901`) y `Matriz_Maestra_v0.xlsx` (`CI-902`):

| ID Métrica | Nombre | Fórmula | Unidad | Umbral oficial acordado (Germán / `ACT-003`) | RNF asociado | Fuente / Script |
|---|---|---|---|---|---|---|
| `MET-001` | Disponibilidad del proceso crítico (`PN-05`) | `A = (T_operativo / T_total) × 100` (`= MTTF / (MTTF + MTTR) × 100`) | `%` | `>= 98.0 %` en ventana controlada de `60 min` (`<= 72 s` de caída acumulada) | `RNF-201` (`RNF-004`) | Sondeo `GET /health` (`1 s`) + `CI-301` + `CI-704` |
| `MET-002` | `MTTF` | `Σ T_operativo / n_fallos` | `min` | `>= 60 min` en operación nominal | `RNF-203` (`RNF-005`) | Logs JSON API + sondeo `/health` + `CI-704` |
| `MET-003` | `MTTR` | `Σ (t_recuperacion - t_inicio_fallo) / n_fallos` | `min` | `<= 1 min` (`60 s`) ante caída de API o PostgreSQL | `RNF-202` (`RNF-005`, `RNF-013`) | Logs de inyección controlada (`CI-301`) + `CI-704` |
| `MET-004` | `MTBF` | `MTTF + MTTR` | `min` | `>= 61 min` proyectado (reportado junto con `MET-001`) | `RNF-203` (`RNF-005`) | Derivado de `MET-002` y `MET-003` en `CI-704` |
| `MET-005` | Tiempo de respuesta `p95` de `POST /doses/{doseId}/administer` | Percentil 95 de latencia HTTP | `ms` | `p95 <= 500 ms` (`p99 <= 1000 ms`, tasa de error `< 1 %`) bajo `20 VUs` durante `2 min` | `RNF-204` (`RNF-006`) | Script `k6` (`CI-702`) + `CI-704` |

---

## 3. Protocolo reproducible de inyección de fallos sobre `infra/docker-compose.yml`

### 3.1 Prerrequisitos y preparación del entorno

1. Verificar que el repositorio esté en el tag o commit exacto a evaluar (`v1.0.0` o `v1.1.0`) y registrarlo en el archivo de evidencia (`RNF-014`).
2. Levantar PostgreSQL desde la raíz del repositorio con datos 100 % sintéticos (sin secretos reales):
   ```powershell
   docker compose -f infra/docker-compose.yml --env-file .env up -d postgres
   docker exec samed-postgres pg_isready -U samed -d samed
   ```
3. Levantar la API NestJS (localmente o con `--profile full` cuando `samed-api` esté habilitado en `infra/docker-compose.yml`) y confirmar salud inicial:
   ```powershell
   Invoke-RestMethod -Uri "http://localhost:3000/health" -Method GET
   ```
4. Precargar el conjunto de datos sintéticos (pacientes con QR, prescripciones `VALIDADA`, lotes vigentes y dosis en estado `DISPENSADA` suficientes para todas las repeticiones).
5. Iniciar el monitor de sondeo continuo `GET /health` cada `1 s` en una consola dedicada, guardando cada muestra en CSV (`timestamp_utc,http_status,latency_ms,db_status`) para calcular `T_operativo`, `t_inicio_fallo` y `t_recuperacion` sin edición manual:
   ```powershell
   # Sondeo reproducible cada 1 segundo (PowerShell)
   "timestamp_utc,http_status,latency_ms,body" | Out-File -Encoding utf8 health_probe.csv
   while ($true) {
     $ts = (Get-Date).ToUniversalTime().ToString("o")
     $sw = [System.Diagnostics.Stopwatch]::StartNew()
     try {
       $resp = Invoke-WebRequest -Uri "http://localhost:3000/health" -TimeoutSec 2 -UseBasicParsing
       $sw.Stop()
       "$ts,$($resp.StatusCode),$($sw.ElapsedMilliseconds),OK" | Add-Content -Encoding utf8 health_probe.csv
     } catch {
       $sw.Stop()
       $code = if ($_.Exception.Response) { [int]$_.Exception.Response.StatusCode } else { 0 }
       "$ts,$code,$($sw.ElapsedMilliseconds),FAIL" | Add-Content -Encoding utf8 health_probe.csv
     }
     Start-Sleep -Milliseconds 1000
   }
   ```

---

### 3.2 Procedimientos de inyección por escenario crítico (`n = 3` repeticiones)

En cada repetición `i ∈ {1, 2, 3}` se dejan transcurrir al menos `60 s` de operación estable entre inyecciones y se registran exactamente cuatro marcas temporales UTC: `t_fault_injected_utc`, `t_fault_detected_utc`, `t_recovery_started_utc` y `t_recovered_utc`.

#### Escenario 1: `FAL-001` (`TC-101`) — Caída abrupta de PostgreSQL (`samed-postgres`)
- **Repeticiones:** `n = 3`.
- **Pasos:**
  1. Confirmar una dosis sintética `D_pre` vía `POST /doses/{D_pre}/administer` y verificar respuesta `201`/`200` y presencia en `dose_administrations` y `audit_logs`.
  2. Registrar `t_fault_injected_utc` y detener abruptamente PostgreSQL:
     ```powershell
     docker stop samed-postgres
     ```
  3. Confirmar en `health_probe.csv` la primera muestra distinta de `200` (`503 Service Unavailable`) → registrar `t_fault_detected_utc`.
  4. Intentar `POST /doses/{D_mid}/administer` durante la caída y verificar que la API responde `ErrorResponse` con `errorId` sin trazas SQL (`RF-019`).
  5. Registrar `t_recovery_started_utc` y reiniciar PostgreSQL:
     ```powershell
     docker start samed-postgres
     ```
  6. Esperar hasta que `docker exec samed-postgres pg_isready -U samed -d samed` retorne `0` y `health_probe.csv` vuelva a registrar `200` → registrar `t_recovered_utc`.
  7. Verificar `RNF-205`: (a) `D_pre` persiste intacta; (b) `D_mid` sigue `DISPENSADA` sin cambios parciales; (c) reintentar `POST /doses/{D_pre}/administer` retorna `409 Conflict` (`RN-004`).

#### Escenario 2: `FAL-002` (`TC-102`) — Caída o reinicio inesperado de la API NestJS
- **Repeticiones:** `n = 3`.
- **Pasos:**
  1. Confirmar una dosis sintética `D_pre` vía `POST /doses/{D_pre}/administer`.
  2. Registrar `t_fault_injected_utc` y detener la API:
     - En contenedor (`--profile full`): `docker stop samed-api`
     - En proceso local: detener el proceso Node.js de `apps/api`.
  3. Confirmar en `health_probe.csv` la primera muestra con `http_status = 0` (`ECONNREFUSED`) → registrar `t_fault_detected_utc`.
  4. Registrar `t_recovery_started_utc` y levantar la API (`docker start samed-api` o comando de arranque de `apps/api`).
  5. Esperar primera muestra `200` en `health_probe.csv` → registrar `t_recovered_utc`.
  6. Verificar `RNF-205`: `D_pre` sigue registrada una única vez y un reintento sobre `D_pre` retorna `409 Conflict`.

#### Escenario 3: `FAL-003` (`TC-103`) — Caída o timeout (`> 3 s`) del servicio externo de interacciones (`PN-03`, `RF-029`)
- **Repeticiones:** `n = 3` (2 por caída total del mock + 1 por latencia inyectada de `5000 ms > INTERACTIONS_TIMEOUT_MS`).
- **Pasos:**
  1. Detener el contenedor/proceso mock del servicio de interacciones (o configurar retardo `5000 ms`). Registrar `t_fault_injected_utc`.
  2. Iniciar validación de una prescripción sintética `P_i` en `PN-03` y medir el tiempo hasta recibir respuesta `UNAVAILABLE` (debe ser `<= 3.5 s`, `RNF-206`).
  3. Verificar que `POST /prescriptions/{P_i}/validate` sin `manualInteractionReviewConfirmed: true` es rechazado y que la UI muestra **"interacciones no verificadas"**.
  4. Enviar `POST /prescriptions/{P_i}/validate` con `manualInteractionReviewConfirmed: true` y nota clínica sintética; verificar que la prescripción pasa a `VALIDADA` con `interactions_checked = false`, `manual_review_confirmed = true` y registro en `audit_logs`.
  5. Restaurar el servicio externo, verificar consulta automática exitosa en una nueva prescripción y registrar `t_recovered_utc`.

#### Escenario 4: `FAL-005` (`TC-105`) — Fallo transaccional de escritura en `audit_logs` durante `PN-05` (`CA-06`, `RF-020`, `RN-006`)
- **Repeticiones:** `n = 3`.
- **Pasos:**
  1. En entorno de pruebas controlado, activar fallo inyectado en la escritura de `audit_logs` (vía flag de prueba en entorno no productivo o trigger temporal `RAISE EXCEPTION` en `audit_logs` dentro de la BD de pruebas). Registrar `t_fault_injected_utc`.
  2. Ejecutar `POST /doses/{D_i}/administer` con QR válido, prescripción `VALIDADA` y dosis `DISPENSADA`.
  3. Verificar respuesta `500` con `ErrorResponse` (`errorId`, sin trazas SQL, `RF-019`).
  4. Verificar rollback atómico (`CA-06`, `RF-020`, `RNF-205`): `SELECT status FROM scheduled_doses WHERE id = '{D_i}'` debe ser `DISPENSADA` y `SELECT COUNT(*) FROM dose_administrations WHERE scheduled_dose_id = '{D_i}'` debe ser `0`.
  5. Desactivar el fallo inyectado, repetir `POST /doses/{D_i}/administer`, confirmar éxito y registro en `audit_logs`, y registrar `t_recovered_utc`.

#### Escenario 5: `FAL-006` (`TC-106`) — Solicitudes concurrentes simultáneas sobre la misma dosis (`RN-004`, `RNF-003`)
- **Repeticiones:** `n = 3` (cada repetición dispara `5` peticiones simultáneas sobre el mismo `doseId`).
- **Pasos:**
  1. Seleccionar una dosis sintética `D_i` en estado `DISPENSADA`.
  2. Lanzar `5` solicitudes `POST /doses/{D_i}/administer` en paralelo (con `k6` o script concurrente).
  3. Verificar que exactamente **1** solicitud responde `201`/`200` y las **4** restantes responden `409 Conflict`.
  4. Verificar en PostgreSQL: exactamente `1` fila en `dose_administrations` para `D_i`, `1` registro `EXITO` y `4` registros `BLOQUEADO` en `audit_logs` (`CA-04`, `RNF-205`).

#### Escenarios complementarios (`FAL-004`, `FAL-007`, `FAL-008`)
- **`FAL-004` (`TC-104`, `n = 1`):** En dispositivo/emulador Android (Expo), sincronizar `PN-05`, activar modo avión, comprobar banner con `lastSyncedAt`, solo lectura y botón de confirmar deshabilitado (`RNF-015`); desactivar modo avión y verificar resincronización antes de confirmar.
- **`FAL-007` (`TC-107`, `n = 1`):** Verificar política de rotación de logs en Docker (`max-size`/`max-file`) y comportamiento de alerta preventiva ante umbral de espacio en disco del host.
- **`FAL-008` (`TC-108`, `n = 1`):** Ejecutar respaldo lógico con `docker exec samed-postgres pg_dump -U samed -Fc samed > backup_test.dump`, simular pérdida controlada en una BD temporal `samed_restore_test`, restaurar con `pg_restore`, medir `MTTR` de restauración y verificar conteos e integridad referencial.

---

### 3.3 Protocolo de prueba de carga `k6` (`CI-702`) para `RNF-204` / `MET-005`

- **Endpoint bajo prueba:** `POST /doses/{doseId}/administer` (proceso crítico `PN-05`).
- **Perfil de carga:** `20` usuarios virtuales concurrentes (`vus: 20`) durante `2 minutos` (`duration: '2m'`).
- **Precondición de datos:** Dataset sintético con suficientes dosis en estado `DISPENSADA` para que cada iteración administre un `doseId` único (evitando contaminar la medición de latencia con respuestas `409 Conflict` de dosis repetidas) y respetando `RN-003` (dosis máxima 24 h).
- **Criterios de umbral en `k6` (`thresholds`):**
  - `http_req_duration`: `p(95) <= 500` ms y `p(99) <= 1000` ms.
  - `http_req_failed`: `rate < 0.01` (`< 1 %`).
- **Comparación `v1.0.0` vs. `v1.1.0`:** Se ejecuta exactamente el mismo script `CI-702` sobre `v1.0.0` (antes de `RFC-001` MFA) y `v1.1.0` (después de `RFC-001` MFA) para demostrar que el cambio de emergencia no degrada `MET-005` por encima del umbral.

---

## 4. Formato de registro para el script de métricas (`CI-704`)

Para eliminar cálculos manuales y garantizar trazabilidad completa, cada ejecución de inyección de fallos se guarda en un archivo CSV y/o JSON con el siguiente esquema exacto, que alimentará directamente al script `CI-704`.

### 4.1 Esquema CSV (`fault_injection_log_<version>.csv`)

```csv
run_id,version_tag,scenario_id,test_case_id,iteration,component,t_fault_injected_utc,t_fault_detected_utc,t_recovery_started_utc,t_recovered_utc,downtime_sec,data_loss_count,duplicate_count,result,evidence_id
```

### 4.2 Esquema JSON (`fault_injection_log_<version>.json`)

```json
{
  "version_tag": "v1.0.0",
  "window_duration_sec": 3600,
  "probe_interval_sec": 1,
  "executed_by": "German",
  "environment": "docker-compose-local",
  "runs": [
    {
      "run_id": "RUN-CNF-001",
      "scenario_id": "FAL-001",
      "test_case_id": "TC-101",
      "iteration": 1,
      "component": "samed-postgres",
      "t_fault_injected_utc": "Sin dato",
      "t_fault_detected_utc": "Sin dato",
      "t_recovery_started_utc": "Sin dato",
      "t_recovered_utc": "Sin dato",
      "downtime_sec": null,
      "data_loss_count": null,
      "duplicate_count": null,
      "result": "No ejecutado",
      "evidence_id": "Sin dato"
    }
  ]
}
```

### 4.3 Reglas de cálculo automático en `CI-704`

1. `downtime_sec_i = (t_recovered_utc - t_fault_detected_utc)` en segundos (verificando consistencia con el conteo de muestras `FAIL` en `health_probe.csv`).
2. `MET-003 (MTTR en min) = (Σ downtime_sec_i / n_fallos) / 60`.
3. `MET-001 (Disponibilidad %) = ((window_duration_sec - Σ downtime_sec_i) / window_duration_sec) × 100`.
4. `MET-002 (MTTF en min)`: calculado desde la corrida nominal de operación continua (`Σ T_operativo / n_fallos`); si `n_fallos = 0` en la ventana nominal, se reporta explícitamente como `> duración_de_ventana_nominal` (sin inventar un denominador artificial).
5. `MET-004 (MTBF en min) = MET-002 + MET-003`.
6. `MET-005 (p95 en ms)`: leído directamente del archivo `--summary-export` JSON generado por `k6` (`CI-702`).

---

## 5. Plan de evidencias (`v1.0.0` y `v1.1.0`)

Conforme a `Convencion_IDs.md` §3 y §4, cada ejecución generará evidencias nombradas con el formato `EVI-TIPO-NNN_descripcion-corta_<tag-o-version>_AAAA-MM-DD.ext`, incluyendo siempre versión/commit, ambiente, fecha, pasos reproducibles y resultado:

| Versión | Evidencias previstas | Qué respaldan | Estado actual |
|---|---|---|---|
| `v1.0.0` *(antes de `RFC-001`)* | `EVI-CNF-001`..`EVI-CNF-008` (`health_probe.csv`, logs JSON de inyección `FAL-001`..`FAL-008`, verificación BD) | `RNF-201`, `RNF-202`, `RNF-203`, `RNF-205`, `RNF-206`, `MET-001`..`MET-004` | `Sin dato` (pendiente `v1.0.0`) |
| `v1.0.0` *(antes de `RFC-001`)* | `EVI-REN-001` (resumen JSON y consola de `k6` `CI-702`, `20 VUs`, `2 min`) | `RNF-204`, `MET-005` | `Sin dato` (pendiente `v1.0.0`) |
| `v1.1.0` *(después de `RFC-001` MFA)* | `EVI-CNF-009`..`EVI-CNF-016` (re-ejecución de inyección tras MFA) | No regresión de `MET-001`..`MET-004` tras `RFC-001` | `Sin dato` (pendiente `v1.1.0`) |
| `v1.1.0` *(después de `RFC-001` MFA)* | `EVI-REN-002` (re-ejecución de `k6` `CI-702` tras MFA) | No regresión de `MET-005` tras `RFC-001` | `Sin dato` (pendiente `v1.1.0`) |

---

## 6. Elementos no verificados y pendientes

- **Sin ejecuciones ni mediciones reales:** Ninguna prueba de inyección de fallos ni prueba de carga `k6` ha sido ejecutada aún porque `apps/api` y `CI-702` no están implementados en esta fase documental.
- **Definición de contenedores faltantes en `infra/docker-compose.yml`:** El servicio `api` (`samed-api`) está comentado en `CI-607` y el contenedor mock del servicio externo de interacciones (`RF-028`/`RF-029`) aún no ha sido agregado a `infra/docker-compose.yml`.
- **Implementación del script `CI-704`:** El script que consume `fault_injection_log_<version>.csv`/`.json`, `health_probe.csv` y la salida JSON de `k6` se implementará en la fase de pruebas y métricas.
- **Actualización de documentos dependientes:** Terry debe incorporar los umbrales de `MET-001` a `MET-005` en `Catalogo_Metricas_v1.md` y registrar `FAL-001..008`, `RSK-100..107` y `RNF-201..206` en `Matriz_Maestra_v0.xlsx`.
