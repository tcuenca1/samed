# Inventario y clasificación de activos de información — SAMed

ID: `CI-202` · Versión: v0 · Fecha: 2026-12-15 · Responsable: Neyls · Estado: Propuesto · Datos sintéticos

Fuentes: `docs/01_sistema/Ficha_SAMed_v1.md`, `docs/01_sistema/Requisitos_v1.md`, `docs/01_sistema/Procesos_v1.md`, `docs/07_configuracion/Convencion_IDs.md`.

## 1. Criterios de valoración

Cada activo se valora en las tres dimensiones clásicas de seguridad de la información:

- **C (Confidencialidad):** impacto de la divulgación no autorizada a roles o terceros sin necesidad de conocer.
- **I (Integridad):** impacto de la alteración, duplicación, omisión o corrupción no autorizada del activo.
- **D (Disponibilidad):** impacto de la indisponibilidad o retraso en el acceso durante la operación clínica.

Escala por dimensión: **Alta**, **Media**, **Baja**.  
**Criticidad global:** **Crítica** (al menos dos dimensiones en Alta con impacto directo en seguridad del paciente o PN-05), **Alta** (al menos una dimensión en Alta o soporte directo a controles críticos), **Media** (dimensiones en Media/Baja sin daño inmediato al paciente).

## 2. Catálogo de activos (`AS-001` a `AS-013`)

| ID | Nombre | Tipo | Descripción | Propietario | C | I | D | Criticidad global | Justificación por impacto al paciente |
|---|---|---|---|---|---|---|---|---|---|
| `AS-001` | Registro de administraciones de dosis (`PN-05`) | Dato | Historial transaccional de dosis administradas u omitidas con actor, hora, QR verificado y resultado. | Enfermería / Responsable clínico | Alta | Alta | Alta | Crítica | Una alteración o pérdida provoca sobredosis por doble administración (`RN-004`) o falta de medicación; la indisponibilidad impide registrar en cama y rompe la trazabilidad (`RN-006`). |
| `AS-002` | Registro de alergias y ficha clínica del paciente (`PN-01`) | Dato | Datos demográficos sintéticos, código QR de pulsera y lista de alergias a principios activos del paciente. | Médico | Alta | Alta | Alta | Crítica | Si se alteran u omiten alergias, el sistema no bloquea principios activos peligrosos (`RN-002`), causando reacciones adversas graves o anafilaxia; su exposición viola `RNF-002`. |
| `AS-003` | Prescripciones médicas y sus estados (`PN-02`/`PN-03`) | Dato | Órdenes médicas con medicamento, dosis, vía, frecuencia, duración y ciclo de estados (`Borrador` a `Completada`). | Médico / Farmacéutico | Alta | Alta | Alta | Crítica | Un cambio no autorizado de estado (p. ej. pasar a `Validada` sin revisión farmacéutica o reactivar una `Suspendida`) viola `RN-001` y deriva en administración de medicamento o dosis incorrecta. |
| `AS-004` | Credenciales de usuarios y hashes de contraseña | Credencial | Identificadores de acceso, roles asignados y hashes seguros (`bcrypt`/`Argon2id`) del personal hospitalario. | Administrador | Alta | Alta | Media | Crítica | Su compromiso permite suplantación de Médico, Farmacéutico o Enfermería, habilitando prescripciones, validaciones o administraciones fraudulentas sin trazabilidad real del actor. |
| `AS-005` | Tokens de sesión JWT y estado de revocación | Credencial | Tokens de acceso firmados, tokens de refresco y registro de revocación por cierre de sesión o desactivación. | Sistema (Backend Auth) | Alta | Alta | Alta | Crítica | El secuestro o no revocación de un token en dispositivos compartidos permite operar con la identidad de otro profesional tras cierre de sesión (`RF-002`) o desactivación (`RF-005`). |
| `AS-006` | Catálogo de medicamentos y dosis máximas diarias | Dato | Maestro sintético de medicamentos, principios activos y límites máximos diarios por principio activo. | Farmacéutico / Administrador | Baja | Alta | Alta | Alta | Una modificación errónea o maliciosa de principios activos o límites diarios desactiva la protección contra sobredosis (`RN-003`) y la coincidencia de alergias (`RN-002`). |
| `AS-007` | Inventario de lotes y fechas de caducidad (`PN-04`) | Dato | Existencias por lote farmacéutico, cantidades disponibles y fechas de vencimiento para dispensación. | Farmacéutico | Baja | Alta | Alta | Alta | Un stock o fecha de caducidad alterados permiten dispensar medicamentos vencidos (`RF-013`) o generar desabastecimiento no detectado, retrasando tratamientos críticos. |
| `AS-008` | Bitácora de auditoría inmutable (`audit_logs`) | Dato | Registro solo-inserción de accesos, operaciones críticas, bloqueos de seguridad y cambios de estado. | Auditor | Media | Alta | Alta | Crítica | Es la evidencia legal y clínica de todo el ciclo (`RN-006`, `RF-021`, `RF-022`). Si puede editarse o borrarse se encubren errores médicos o intrusiones; si no puede escribirse, `PN-05` se bloquea por atomicidad. |
| `AS-009` | API REST SAMed (lógica de negocio y Guards RBAC) | Componente | Servicio NestJS que centraliza autenticación, autorización por rol, validaciones y el módulo crítico `PN-05`. | Equipo de Ingeniería (Backend) | Media | Alta | Alta | Crítica | Centraliza la autorización por rol (`RF-003`) y todas las reglas `RN-001` a `RN-006`. Un fallo de integridad o autorización en la API expone datos clínicos o permite evadir controles críticos desde clientes externos. |
| `AS-010` | Base de datos PostgreSQL y respaldos | Componente | Instancia relacional PostgreSQL 16 con restricciones ACID (`UNIQUE`/`CHECK`/`FK`) y copias de respaldo. | Administrador de Infraestructura | Alta | Alta | Alta | Crítica | Almacena la totalidad de los datos clínicos, de inventario y auditoría. Su corrupción, acceso no autorizado o pérdida sin respaldo recuperable detiene la operación hospitalaria y compromete la integridad histórica (`RNF-003`, `RNF-013`). |
| `AS-011` | Aplicación móvil Android en dispositivo compartido de enfermería | Componente | App Expo/Android usada en sala para escanear QR (`PN-05`), consultar alertas (`PN-06`) y mantener caché solo lectura. | Enfermería / Móvil (Neyls) | Media | Alta | Alta | Alta | Opera junto a la cama del paciente (`PN-05`, `PN-06`) en terminales compartidos por turnos. Una sesión abierta sin bloqueo o caché manipulada puede provocar registro sobre paciente equivocado (`RN-005`) o intentos inconsistentes sin conexión (`RNF-015`). |
| `AS-012` | Integración con servicio externo de interacciones medicamentosas | Proceso | Flujo HTTP de consulta de interacciones farmacológicas durante `PN-03` con timeout y fallback manual auditado. | Farmacéutico / Backend | Baja | Alta | Media | Alta | Respuestas manipuladas, malformadas o bloqueos sin timeout durante `PN-03` pueden ocultar interacciones graves o paralizar la validación farmacéutica (`RF-028`, `RF-029`). |
| `AS-013` | Secretos de configuración (`.env`, clave de firma JWT y credenciales BD) | Credencial | Variables sensibles de entorno usadas en ejecución local/despliegue, excluidas del repositorio Git (`RNF-110`). | Administrador de Infraestructura / Líder GC | Alta | Alta | Alta | Crítica | Su filtración en repositorio público o logs permite forjar tokens JWT con cualquier rol o acceder directamente a PostgreSQL, evadiendo todas las reglas clínicas y de auditoría. |

## 3. Trazabilidad y pendientes

- **Relación con RNF de seguridad:** cada activo `AS-001` a `AS-013` es protegido por uno o más requisitos de `docs/02_seguridad/RNF_Seguridad_v1.md` (`RNF-101` a `RNF-112`).
- **Pendiente de siguiente iteración:** modelado de amenazas (`AM-NNN`), vulnerabilidades (`VU-NNN`), matriz de riesgos (`RSK-001+`) y controles (`CTL-001+`) enlazados a estos activos.
- **Datos:** todo escenario, paciente y catálogo asociado a estos activos es 100 % sintético.
