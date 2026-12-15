# Arquitectura del sistema SAMed

ID: `CI-104` · Versión: `v1` · Fecha: `2026-12-15` · Estado: `Propuesto` · Datos 100 % sintéticos

Fuentes: `docs/01_sistema/Ficha_SAMed_v1.md`, `docs/01_sistema/Requisitos_v1.md`, `docs/01_sistema/Procesos_v1.md`, `docs/07_configuracion/Convencion_IDs.md`.

> Nota: Los valores marcados como *(propuesto)* están pendientes de confirmación por el equipo. Los umbrales cuantitativos de confiabilidad y rendimiento (`RNF-201+`, Germán) y seguridad detallada (`RNF-101+`, Neyls) se completan en sus documentos respectivos; aquí se documenta "Sin dato" donde corresponda.

---

## 1. Vista de contenedores

SAMed sigue una arquitectura cliente-servidor centralizada donde toda la lógica clínica, las reglas de negocio (`RN-001` a `RN-006`), la autorización por rol (`RF-003`) y la auditoría (`RF-021`) se ejecutan exclusivamente en el servidor de API (`RNF-011`).

```mermaid
flowchart TB
    subgraph Clientes["Capa de Presentación (Clientes)"]
        WEB["Aplicación Web<br/>React + Vite (TypeScript)<br/>Escritorio y móvil responsivo (RNF-008, RNF-009)<br/>Médico, Farmacéutico, Enfermería, Admin, Auditor"]
        MOB["Aplicación Móvil Android<br/>Expo / React Native (TypeScript)<br/>PN-05 (QR + Administración) y PN-06 (Alertas)<br/>Solo Enfermería · Caché local solo lectura (RNF-015)"]
    end

    subgraph Backend["Capa de Aplicación (Servidor)"]
        API["API REST SAMed<br/>NestJS (Node.js + TypeScript)<br/>JWT + RBAC + Validación + Transacciones ACID<br/>Módulo crítico Cleanroom: administrations (PN-05)"]
    end

    subgraph Datos["Capa de Persistencia"]
        DB[("Base de Datos Relacional<br/>PostgreSQL 16<br/>Restricciones UNIQUE/CHECK/FK + Bloqueo transaccional")]
    end

    subgraph Externos["Servicios Externos"]
        INT["Servicio Externo de Interacciones<br/>(HTTP REST simulado / configurable)<br/>Consulta de interacciones en PN-03 (RF-028, RF-029)"]
    end

    WEB -->|"HTTPS / JSON + Bearer JWT"| API
    MOB -->|"HTTPS / JSON + Bearer JWT"| API
    API -->|"Prisma ORM / SQL transaccional (TCP 5432)"| DB
    API -->|"HTTP JSON con timeout y fallback manual (RF-028, RF-029)"| INT
```

### Responsabilidad de cada contenedor

| Contenedor | Tecnología | Responsabilidad principal | Requisitos clave |
|---|---|---|---|
| **Web** | React + Vite + TypeScript | Interfaz para los 5 roles (admisión, alergias, prescripción, validación, dispensación, administración, tablero, auditoría). Valida formato en cliente como primera barrera (`RF-018`) sin duplicar reglas críticas. | `RF-001`..`RF-029`, `RNF-008`, `RNF-009`, `RNF-011` |
| **Móvil Android** | Expo (React Native + TypeScript) | Ejecución junto a la cama de `PN-05` (escaneo de QR con cámara y confirmación) y `PN-06` (alertas y dosis pendientes). Almacena copia local solo lectura con marca de antigüedad y bloquea confirmaciones sin red (`RNF-015`). | `RF-014`, `RF-015`, `RF-024`, `RF-026`, `RF-027`, `RNF-010`, `RNF-015` |
| **API SAMed** | NestJS + TypeScript + Prisma | Única autoridad de autenticación, autorización por rol, reglas `RN-001`..`RN-006`, transacciones ACID, auditoría inmutable y orquestación con el servicio externo de interacciones. | `RF-001`..`RF-029`, `RNF-002`, `RNF-003`, `RNF-011`, `RNF-013` |
| **PostgreSQL 16** | PostgreSQL 16 (`alpine` en contenedor) | Persistencia relacional ACID de usuarios, pacientes, alergias, prescripciones, lotes, dosis, administraciones y auditoría con restricciones de integridad físicas. | `RN-001`..`RN-006`, `RF-020`, `RNF-003`, `RNF-013` |
| **Servicio de Interacciones** | Servicio HTTP simulado (mock/stub) | Recibe principio activo y medicación vigente del paciente y devuelve posibles interacciones durante `PN-03`. Si falla o excede timeout, la API degrada de forma segura exigiendo confirmación manual auditada (`RF-029`). | `RF-028`, `RF-029` |

---

## 2. Arquitectura por capas en la API (`RNF-011`)

La API NestJS impone una separación estricta en tres capas internas más una franja de infraestructura transversal, garantizando que ni las interfaces ni los controladores accedan directamente a la base de datos y que todas las reglas clínicas vivan en el servidor (`RNF-011`).

```mermaid
flowchart LR
    REQ["Petición HTTP"] --> PIPE["Pipes / Guards / Interceptors<br/>JWT · RBAC · Validación DTO · Logging"]
    PIPE --> CTRL["1. Controladores<br/>(HTTP, rutas, códigos de estado,<br/>serialización OpenAPI)"]
    CTRL --> SVC["2. Servicios de Dominio<br/>(Reglas RN-001..RN-006,<br/>transiciones de estado, orquestación)"]
    SVC --> REPO["3. Repositorios / Prisma<br/>(Consultas parametrizadas,<br/>$transaction, SELECT FOR UPDATE)"]
    REPO --> PG[("PostgreSQL 16")]
    CTRL -.->|"Excepciones"| FILT["Global ExceptionFilter<br/>(errorId, sin stack trace, RF-019)"]
```

| Capa | Qué hace | Qué NO puede hacer |
|---|---|---|
| **Controladores (`*.controller.ts`)** | Recibir HTTP, declarar roles permitidos (`@Roles`), delegar en el servicio y devolver DTOs de respuesta conforme a `packages/shared/openapi.yaml` (`CI-605`). | No contiene reglas de negocio, no accede a `PrismaService` ni construye consultas SQL. |
| **Servicios (`*.service.ts`)** | Implementar casos de uso (`PN-01`..`PN-06`), verificar reglas `RN-001`..`RN-006`, coordinar transacciones ACID y registrar eventos de auditoría. | No manipula objetos HTTP (`req`/`res`) ni expone detalles internos de BD. |
| **Repositorios / Prisma (`*.repository.ts` / `PrismaService`)** | Encapsular acceso a PostgreSQL mediante Prisma Client y transacciones explícitas (`$transaction`, bloqueos pesimistas donde aplique). | No toma decisiones de autorización de roles ni formatea respuestas HTTP. |

---

## 3. Módulos de NestJS

| Módulo | Procesos / Dominio | Responsabilidad | Requisitos cubiertos |
|---|---|---|---|
| `auth` | Transversal | Inicio de sesión (`RF-001`), emisión y revocación de sesiones/tokens (`RF-002`), perfil actual (`/auth/me`), validación de usuario activo (`RF-005`). | `RF-001`, `RF-002`, `RF-005`, `RF-021` |
| `users` | Transversal | Alta de usuarios con rol (`RF-004`) y activación/desactivación (`RF-005`). Uso exclusivo de `ADMINISTRADOR`. | `RF-003`, `RF-004`, `RF-005`, `RF-021` |
| `patients` | `PN-01` | Admisión de pacientes con identificador único y QR (`RF-006`), búsqueda (`RF-023`) y registro/consulta de alergias a principios activos (`RF-007`). Restringe datos clínicos detallados al rol `ADMINISTRADOR` (`RNF-002`). | `RF-006`, `RF-007`, `RF-023`, `RNF-002` |
| `prescriptions` | `PN-02`, `PN-03` | Creación de borrador, emisión (`RF-008`), suspensión con cancelación de dosis pendientes (`RF-016`), consulta de catálogo de medicamentos e historial trazable completo (`RF-017`). | `RF-008`, `RF-016`, `RF-017` |
| `pharmacy` | `PN-03`, `PN-04` | Validación o rechazo farmacéutico con bloqueo por alergia/dosis máxima (`RF-009`, `RF-010`, `RN-002`, `RN-003`), generación de dosis programadas (`RF-011`), gestión de lotes (`RF-012`) y dispensación atómica con descuento de stock (`RF-013`). Impide que el médico valide su propia prescripción. | `RF-009`..`RF-013`, `RF-020`, `RF-028`, `RF-029`, `RNF-003` |
| `administrations` | **`PN-05` (Módulo crítico Cleanroom)** | Consulta de dosis pendientes (`RF-024`), verificación en servidor de `RN-001` a `RN-006` (estado validada/dispensada, alergias vigentes, acumulado 24 h, no duplicidad bajo concurrencia, QR de pulsera), registro atómico con auditoría (`RF-014`, `RF-020`), cierre automático de prescripción a `COMPLETADA` y registro de omisiones con motivo (`RF-015`). | `RF-014`, `RF-015`, `RF-020`, `RF-021`, `RF-024`, `RN-001`..`RN-006`, `RNF-003`, `RNF-006`, `RNF-013` |
| `audit` | Transversal | Escritura inmutable (*append-only*) de eventos de auditoría dentro o fuera de transacciones (`RF-021`, `RN-006`) y consulta filtrada de solo lectura para `AUDITOR` (`RF-022`). No expone operaciones de actualización ni borrado. | `RF-021`, `RF-022`, `RN-006` |
| `alerts` | `PN-06` | Cálculo y consulta de alertas de dosis próximas (15 min antes, propuesto, `RF-026`) y atrasadas (> 30 min, propuesto, `RF-027`), diferenciando dosis sin dispensar para aviso a Farmacia. | `RF-024`, `RF-026`, `RF-027` |
| `reports` | `PN-05`, `PN-06` | Generación del tablero agregado de dosis administradas, omitidas y atrasadas por rango de fechas (`RF-025`). | `RF-025` |
| `interactions-client` | `PN-03` | Cliente HTTP aislado hacia el servicio externo de interacciones con timeout configurable (`INTERACTIONS_TIMEOUT_MS`). Ante fallo o timeout devuelve estado `UNAVAILABLE` para activar el flujo de confirmación manual auditada (`RF-029`). | `RF-028`, `RF-029` |

Adicionalmente, el módulo transversal `health` expone `GET /health` para monitoreo de disponibilidad (`RNF-004`, `RNF-005`, `MET-001`) verificando conectividad con PostgreSQL sin exponer credenciales ni trazas.

---

## 4. Controles transversales y punto de aplicación

| Control transversal | Mecanismo en SAMed | Dónde se aplica | Requisitos / Reglas |
|---|---|---|---|
| **Autenticación JWT** | Token Bearer firmado (`HS256` con `JWT_SECRET`) + validación de sesión activa en BD (`RefreshToken` / `Session`) y estado `active = true` del usuario en cada petición protegida. Al cerrar sesión (`POST /auth/logout`) o desactivar al usuario (`PATCH /users/{id}/status`), el token/sesión queda revocado de inmediato y devuelve `401`. | `JwtAuthGuard` global en NestJS (excepto `/auth/login` y `/health`). | `RF-001`, `RF-002`, `RF-005` |
| **Autorización por rol (RBAC en servidor)** | Decorador `@Roles(...)` + `RolesGuard` evaluado en el servidor después de `JwtAuthGuard`. Si el rol no está autorizado devuelve `403 Forbidden` sin modificar datos. Además, los controladores/servicios de `patients` y `prescriptions` bloquean acceso clínico detallado al rol `ADMINISTRADOR` (`RNF-002`), y `pharmacy` impide auto-validación (`prescribedById !== validatedById`). | `RolesGuard` en todos los controladores protegidos + reglas de negocio en servicios. | `RF-003`, `RNF-002` |
| **Validación de entradas** | Esquemas compartidos (`Zod` o `class-validator` vía `ValidationPipe` global con `whitelist: true` y `forbidNonWhitelisted: true`) en el servidor, replicando validación de formato en Web y Móvil. Rechaza dosis ≤ 0, fechas inválidas, campos vacíos o tipos erróneos con `400 Bad Request`. | `ValidationPipe` global en API + formularios en Web y Móvil. | `RF-018` |
| **Manejo global de errores** | `AllExceptionsFilter` global captura cualquier excepción HTTP, de dominio o de Prisma, genera un `errorId` (UUID v4), registra el detalle técnico únicamente en el log del servidor y responde un JSON estándar `ErrorResponse` (`errorId`, `statusCode`, `code`, `message`, `timestamp`, `path`) sin stack traces, consultas SQL ni secretos. | `AllExceptionsFilter` registrado en `main.ts` de la API. | `RF-019` |
| **Transacciones atómicas y concurrencia** | `prisma.$transaction(async (tx) => ...)` con nivel de aislamiento adecuado y bloqueo de fila (`SELECT ... FOR UPDATE`) sobre `scheduled_doses` y `medication_batches`. Garantiza que dispensación (`PN-04`) y administración + auditoría (`PN-05`, `RN-006`) sean todo-o-nada y que dos solicitudes concurrentes sobre la misma dosis produzcan un solo registro (`RN-004`, `RNF-003`). | Servicios `pharmacy` (`PN-03`, `PN-04`), `prescriptions` (suspensión) y `administrations` (`PN-05`). | `RF-020`, `RN-004`, `RN-006`, `RNF-003`, `RNF-013` |
| **Logging estructurado JSON** | Interceptor de solicitudes HTTP y logger estructurado en formato JSON (`timestamp`, `level`, `requestId`, `errorId`, `userId`, `role`, `method`, `path`, `statusCode`, `durationMs`, `component`). Permite reconstruir fallos y recuperaciones (`MTTF`, `MTTR`, `MTBF`, disponibilidad) sin volcar contraseñas ni tokens. | `LoggingInterceptor` + `AllExceptionsFilter` + módulo `health`. | `RF-019`, `RF-021`, `RNF-005` |
| **Estrategia offline del móvil (`RNF-015`)** | La app Android (Expo) persiste localmente (AsyncStorage / SQLite cifrado o almacenamiento local de sesión) únicamente la última lista consultada de dosis pendientes con marca temporal `lastSyncedAt`. Al detectar pérdida de conectividad: (1) muestra banner visible con la antigüedad de los datos, (2) mantiene consulta en **solo lectura**, y (3) **bloquea** el botón de confirmar administración/omisión para evitar violar `RN-003` (máximo 24 h) y `RN-004` (doble administración). Al recuperar conexión, refresca la lista desde la API antes de permitir confirmar. | Capa de estado/red en la app móvil Expo (`apps/mobile`). | `RNF-015`, `RN-003`, `RN-004`, `RNF-013` |

---

## 5. Estrategia de confiabilidad, recuperación y degradación controlada

1. **Recuperación ante caída de API o PostgreSQL (`RNF-013`):**
   - Toda operación crítica (`PN-04`, `PN-05`) se confirma en el cliente únicamente después del `COMMIT` exitoso en PostgreSQL.
   - Si la API o la BD caen a mitad de la transacción, PostgreSQL ejecuta `ROLLBACK` automático (`RF-020`).
   - Si el cliente reintenta una administración cuya transacción sí llegó a confirmarse antes de perder la respuesta, la restricción `UNIQUE(scheduled_dose_id)` y el estado `ADMINISTRADA` impiden la duplicación (`RN-004`) y devuelven conflicto controlado (`409 Conflict`).
2. **Degradación controlada del servicio externo (`RF-028`, `RF-029`):**
   - `interactions-client` aplica un timeout acotado (`INTERACTIONS_TIMEOUT_MS`, por defecto 3000 ms, propuesto).
   - Ante error HTTP, fallo de red o timeout, no bloquea indefinidamente la validación: devuelve estado `UNAVAILABLE`, la UI muestra **"interacciones no verificadas"** y el endpoint `POST /prescriptions/{id}/validate` exige el campo booleano `manualInteractionReviewConfirmed: true` con justificación opcional, registrándolo explícitamente en `audit_logs`.
3. **Observabilidad para métricas (`RNF-004`, `RNF-005`, `MET-001`):**
   - `GET /health` comprueba proceso API + `SELECT 1` en PostgreSQL y responde `200 OK` o `503 Service Unavailable` con marca de tiempo y estado de componentes.
   - Los objetivos numéricos de disponibilidad, latencia (`RNF-006`) y carga están marcados como **Sin dato (Germán, `RNF-201+`)** hasta su formalización.

---

## 6. Matriz de trazabilidad arquitectónica (`RF-001`..`RF-029` y `RNF-001`..`RNF-015`)

### 6.1 Requisitos funcionales

| ID | Módulo(s) API | Contenedor(es) | Control / Mecanismo arquitectónico |
|---|---|---|---|
| `RF-001` | `auth` | Web, Móvil, API, PostgreSQL | `POST /auth/login`, hash de contraseña, JWT + registro de sesión. |
| `RF-002` | `auth` | Web, Móvil, API, PostgreSQL | `POST /auth/logout`, revocación de sesión/token en BD (`401` posterior). |
| `RF-003` | Transversal (`auth`) | API | `JwtAuthGuard` + `RolesGuard` en servidor (`403` ante rol no permitido). |
| `RF-004` | `users` | Web, API, PostgreSQL | `POST /users` exclusivo de `ADMINISTRADOR`. |
| `RF-005` | `users`, `auth` | Web, API, PostgreSQL | `PATCH /users/{id}/status` + verificación de usuario activo en `JwtAuthGuard`. |
| `RF-006` | `patients` | Web, API, PostgreSQL | `POST /patients`, generación de identificador único y `qrCode` único. |
| `RF-007` | `patients` | Web, API, PostgreSQL | `POST /patients/{id}/allergies` exclusivo de `MEDICO`, índice `(patient_id, active_ingredient)`. |
| `RF-008` | `prescriptions` | Web, API, PostgreSQL | `POST /prescriptions` + `POST /prescriptions/{id}/emit` (`MEDICO`). |
| `RF-009` | `pharmacy` | Web, API, PostgreSQL | `POST /prescriptions/{id}/validate` y `/reject` (`FARMACEUTICO`, distinto del prescriptor). |
| `RF-010` | `pharmacy` | API, PostgreSQL | Bloqueo en servidor por `RN-002` (alergia) y `RN-003` (dosis máxima 24 h). |
| `RF-011` | `pharmacy` | API, PostgreSQL | Generación transaccional de `ScheduledDose` (frecuencia × duración) al validar. |
| `RF-012` | `pharmacy` | Web, API, PostgreSQL | `POST /pharmacy/batches` con cantidad y fecha de caducidad. |
| `RF-013` | `pharmacy` | Web, API, PostgreSQL | `POST /pharmacy/doses/{doseId}/dispense` atómica con `CHECK (quantity_available >= 0)` y vigencia de lote. |
| `RF-014` | `administrations` | Web, Móvil, API, PostgreSQL | `POST /doses/{doseId}/administer` (Cleanroom `PN-05`) verificando `RN-001`..`RN-006`. |
| `RF-015` | `administrations` | Web, Móvil, API, PostgreSQL | `POST /doses/{doseId}/omit` con motivo obligatorio y auditoría. |
| `RF-016` | `prescriptions` | Web, API, PostgreSQL | `POST /prescriptions/{id}/suspend` cancelando en transacción dosis `PROGRAMADA`/`DISPENSADA`. |
| `RF-017` | `prescriptions` | Web, API, PostgreSQL | `GET /prescriptions/{id}/history` consolidando prescripción, validación, dispensación, administración y auditoría. |
| `RF-018` | Transversal | Web, Móvil, API | Validación en cliente + `ValidationPipe`/Zod en servidor. |
| `RF-019` | Transversal | API | `AllExceptionsFilter` con `ErrorResponse` y `errorId`, sin trazas ni secretos. |
| `RF-020` | `pharmacy`, `prescriptions`, `administrations` | API, PostgreSQL | `prisma.$transaction` con rollback automático ante fallo parcial. |
| `RF-021` | `audit` | API, PostgreSQL | Inserción *append-only* en `audit_logs` para accesos, operaciones críticas y cambios de estado. |
| `RF-022` | `audit` | Web, API, PostgreSQL | `GET /audit` solo lectura exclusivo de `AUDITOR`, sin endpoints de escritura/borrado. |
| `RF-023` | `patients` | Web, API, PostgreSQL | `GET /patients?q=` con control de rol autorizado. |
| `RF-024` | `administrations` | Web, Móvil, API, PostgreSQL | `GET /doses/pending` filtrada por paciente/hora (excluye `ADMINISTRADA`, `OMITIDA`, `CANCELADA`). |
| `RF-025` | `reports` | Web, API, PostgreSQL | `GET /reports/dashboard` con agregación por rango de fechas. |
| `RF-026` | `alerts` | Web, Móvil, API, PostgreSQL | `GET /alerts` detectando dosis próximas (ventana configurable, 15 min propuesto). |
| `RF-027` | `alerts` | Web, Móvil, API, PostgreSQL | `GET /alerts` marcando dosis atrasadas (> 30 min propuesto) y aviso a Farmacia si no están dispensadas. |
| `RF-028` | `interactions-client`, `pharmacy` | Web, API, Servicio Interacciones | Consulta HTTP al servicio externo durante `PN-03`. |
| `RF-029` | `interactions-client`, `pharmacy`, `audit` | Web, API, Servicio Interacciones | Fallback seguro "interacciones no verificadas" + confirmación manual obligatoria y auditada. |

### 6.2 Requisitos no funcionales

| ID | Cómo lo soporta la arquitectura | Dependencias / Estado |
|---|---|---|
| `RNF-001` | Separación de controles en Guards, Pipes, ExceptionFilter, transacciones y servicio externo aislado. | Detalle de riesgos en `RNF-101+` (Neyls). |
| `RNF-002` | `RolesGuard` + proyección de DTOs impiden que `ADMINISTRADOR` consulte historia clínica detallada o alergias/prescripciones clínicas. | Detalle en `RNF-101+` (Neyls). |
| `RNF-003` | Transacciones ACID + `SELECT ... FOR UPDATE` + `UNIQUE(scheduled_dose_id)` + `CHECK (quantity_available >= 0)`. | Validado en diseño de BD (`CI-105`). |
| `RNF-004` | Servicio stateless escalable + `GET /health` + contenedor PostgreSQL con healthcheck y política `restart: unless-stopped`. | Umbral objetivo: Sin dato (Germán, `RNF-201+`). |
| `RNF-005` | Logs JSON estructurados con `component`, `timestamp` y `errorId` + sondeo de `/health`. | Detalle en `RNF-201+` (Germán). |
| `RNF-006` | Índices en PostgreSQL para `PN-05` (dosis, alergias, administraciones 24 h) y consultas parametrizadas acotadas. | Umbral y carga: Sin dato (Germán, `RNF-201+`). |
| `RNF-007` | Flujo dedicado de `PN-05` en Web y Móvil con escaneo QR y mensajes claros de bloqueo. | Validación de usabilidad en pruebas. |
| `RNF-008` | Frontend React + Vite estándar compatible con Chrome y Firefox actuales. | Versiones exactas se registran en evidencia `EVI-MOV`. |
| `RNF-009` | Diseño responsivo en Web para 1366×768 y 360×800 px (propuesto). | Verificación visual en pruebas. |
| `RNF-010` | App Expo Android enfocada en `PN-05` y `PN-06`. | Versión mínima Android: Sin dato (Neyls). |
| `RNF-011` | Capas estrictas Controlador → Servicio → Repositorio (Prisma); clientes solo consumen API REST. | Verificable por revisión de código. |
| `RNF-012` | Módulos, contrato OpenAPI (`CI-605`), BD (`CI-105`) y arquitectura (`CI-104`) referencian IDs oficiales. | Trazabilidad continua en matriz maestra. |
| `RNF-013` | Commit atómico en PostgreSQL + idempotencia/conflicto controlado por `UNIQUE(scheduled_dose_id)` al reintentar tras recuperación. | Verificable mediante inyección de fallos (`EVI-CNF`). |
| `RNF-014` | Entorno reproducible en `infra/docker-compose.yml` (`CI-607`) y contrato `openapi.yaml` (`CI-605`) versionados en Git. | Evidencias ligadas a commit/tag. |
| `RNF-015` | Caché local solo lectura en Expo con marca de antigüedad y bloqueo de confirmación sin conexión. | Propuesto; pendiente confirmación final del equipo. |
