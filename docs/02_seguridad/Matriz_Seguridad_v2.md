# Matriz de seguridad, análisis de riesgos y controles — SAMed (v2 tras RFC-001)

ID: `CI-203` · Versión: v2 · Fecha: 2026-12-16 · Responsable: Neyls · Estado: En trabajo (`rfc/RFC-001-mfa` → `v1.1.0`)

Reemplaza operativamente a `Matriz_Seguridad_v1.md` (que permanece congelada en `v1.0.0`) incorporando los riesgos y controles derivados del cambio de emergencia **`RFC-001` (MFA en operaciones críticas)** y los resultados verificados de `v1.0.0` (`EVI-SEG-001`).

---

## 1. Resumen de estado de riesgos base (`RSK-001` a `RSK-015`)

Los 15 riesgos altos de `v1.0.0` (`RSK-001` a `RSK-015`) fueron mitigados con `CTL-001` a `CTL-015` y verificados en `v1.0.0` (`EVI-SEG-001`, `12/12` pruebas de seguridad + `100/100` Cleanroom `EVI-PRU-301` + Android `EVI-ENT-002/003`). En `v1.1.0` se re-ejecutan íntegramente mediante regresión (`MET-010 = 100 %`).

---

## 2. Nuevos riesgos y controles por `RFC-001` (MFA *step-up*)

| ID Riesgo | Activo(s) | Amenaza (`AM`) | Vulnerabilidad (`VU`) | P | I | Nivel (`P×I`) | Prioridad | Riesgo Alto (`MET-011`) | Control(es) (`CTL`) | Requisitos respaldo | Etapa(s) | Prueba (`TC`) | Evidencia prevista |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `RSK-016` | `AS-001`, `AS-003`, `AS-005`, `AS-009` | `AM-016`: Ejecución de una operación crítica (`administer`, `validate`, `dispense`, `suspend`, gestión de usuarios) aprovechando una sesión JWT activa desatendida o robada. | `VU-016`: Autenticación de un solo factor (contraseña + JWT) suficiente para confirmar acciones clínicas o administrativas irreversibles. | 4 | 5 | 20 | Crítica | Sí (`≥12`, `I=5`) | `CTL-016`: Guard global `MfaGuard` (`@RequireMfa()`) en los 6 endpoints críticos exigiendo *step-up* TOTP RFC 6238 vigente en `refresh_tokens.mfa_verified_at` (TTL 15 min), incluyendo emergencia `RF-034` (`INV-008` / `PRO_008`). | `RF-038`, `RFC-001`, `RNF-001` | Diseño, Implementación, Verificación, Pruebas | `TC-215`, `TC-216`, `TC-217`, `TC-218` | `EVI-SEG-002`, `EVI-MOD-003` (`v1.1.0`) |
| `RSK-017` | `AS-001`, `AS-009`, `AS-011` | `AM-017`: Degradación de disponibilidad clínica o bloqueo de enfermería junto a la cama por falla de servicio MFA externo, expiración abrupta de sesiones existentes o pérdida del dispositivo TOTP. | `VU-017`: Dependencia de proveedor SMS/SMTP externo, revocación forzada de sesiones `v1.0.0` al desplegar MFA o ausencia de mecanismo de contingencia ante pérdida de autenticador. | 4 | 4 | 16 | Alta | Sí (`≥12`) | `CTL-017`: Cálculo TOTP RFC 6238 100 % local (`node:crypto`, 0 llamadas externas), preservación de sesiones previas (responde `403 MFA_REQUIRED` sin revocar JWT), ventana *step-up* de 15 min por ronda y códigos de respaldo de un solo uso hasheados en BD. | `RF-038`, `RNF-113`, `RNF-004`, `RFC-001` | Diseño, Implementación, Pruebas, Carga | `TC-215`, `TC-219`, `TC-220`, `k6` `v1.1.0` | `EVI-SEG-002`, `EVI-CAR-002` (`v1.1.0`) |
| `RSK-018` | `AS-004`, `AS-005`, `AS-008` | `AM-018`: Ataque de fuerza bruta sobre códigos TOTP de 6 dígitos o reutilización de códigos de respaldo ya consumidos. | `VU-018`: Verificación MFA sin límite de intentos fallidos, sin auditoría de rechazos o sin invalidación inmediata de códigos de respaldo tras uso. | 3 | 4 | 12 | Alta | Sí (`≥12`) | `CTL-018`: Bloqueo temporal MFA de 15 min tras 5 intentos fallidos (`429 MFA_LOCKED`), eliminación atómica del código de respaldo usado y registro obligatorio en `audit_logs` (`AUTH_MFA_VERIFY`, `AUTH_MFA_LOCKOUT`, `MFA_STEPUP_REQUIRED`). | `RF-038`, `RF-021`, `RNF-104`, `RNF-107` | Implementación, Pruebas | `TC-221`, `TC-222`, `TC-223`, `TC-224` | `EVI-SEG-002` (`v1.1.0`) |

---

## 3. Análisis de tensión MFA vs Disponibilidad (Enunciado §7 / Etapa 7)

| Tensión identificada | Impacto si no se mitiga | Decisión de diseño adoptada | Verificación objetiva |
|---|---|---|---|
| **Velocidad en sala / emergencia (`RF-034`)** | Pedir TOTP en cada dosis retrasa la administración junto a la cama | Ventana *step-up* de 15 min por sesión: enfermería verifica una sola vez al iniciar su ronda; cubre administración estándar y emergencia | `TC-218` (emergencia con MFA), `EVI-MOD-003` (`PRO_008`) |
| **Compatibilidad de sesiones activas en despliegue** | Expulsar sesiones `v1.0.0` provocaría caída percibida en cambios de turno | `verifyAccessToken()` mantiene válidos los JWT existentes; solo al intentar una de las 5 ops críticas sin `mfa_verified_at` vigente pide *step-up* (`403 MFA_REQUIRED`) | `TC-215`, `TC-216` |
| **Disponibilidad sin terceros** | Proveedor SMS/email externo introduciría punto único de fallo y latencia | TOTP RFC 6238 calculado localmente (~0.05 ms) + lectura en la misma query `refresh_tokens` existente (0 queries extra en endpoints no críticos) | `EVI-CAR-002` (`k6` `p95 <= 500 ms`, `MET-001 >= 98 %`) |
| **Pérdida/descarga del teléfono TOTP** | Personal clínico bloqueado para administrar medicación | 5 códigos de respaldo de un solo uso hasheados (SHA-256) emitidos en enrolamiento/semilla | `TC-219`, `TC-220` |

## 4. Riesgos residuales documentados

- Un dispositivo desbloqueado cuya sesión ya haya completado *step-up* MFA conserva autorización crítica durante el remanente de la ventana de 15 min (mitigado por el cierre automático por inactividad de 5 min en móvil `RNF-111` y `POST /auth/logout`).
- Los secretos TOTP sintéticos de los usuarios semilla solo existen para pruebas locales reproducibles; en despliegue productivo cada usuario debe enrolar su propio secreto vía `POST /auth/mfa/enroll` + `POST /auth/mfa/confirm`.
