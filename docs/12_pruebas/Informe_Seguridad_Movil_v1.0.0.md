# Informe de seguridad y verificación móvil Android — SAMed `v1.0.0`

ID: `CI-205` · Versión evaluada: `v1.0.0` (candidato en `develop`) · Fecha: `2026-12-16` · Responsable: `Neyls` · Datos 100 % sintéticos

---

## 1. Pruebas automatizadas de seguridad (`TC-201..214`)

Evidencia literal: `evidencias/SEG/EVI-SEG-001_pruebas-seguridad_v1.0.0_2026-12-16.txt`.

| Rango | Controles verificados | Archivo | Resultado |
|---|---|---|---|
| `TC-201..208` | JWT 30 min (`RF-036`), bloqueo 5 intentos / 15 min (`429`, `RF-030`), revocación inmediata (`RF-002`/`RF-005`), `JwtAuthGuard`, `RolesGuard` + auditoría `403` (`RF-035`, `RNF-108`) | `apps/api/test/security/auth-rbac.spec.ts` | **Pasa** |
| `TC-209..214` | Bloqueo *mass assignment* (`CTL-008`), sanitización `RF-019` sin SQL/stack (`CTL-014`), `AuditRepository` *append-only* (`CTL-011`), no auto-validación (`RF-032`), separación de datos clínicos (`RNF-108`) | `apps/api/test/security/security-controls.spec.ts` | **Pasa** |
| CI `secretos` | Escaneo `gitleaks` sobre historial completo en GitHub Actions | `.github/workflows/ci.yml` | **0 secretos** |

---

## 2. Verificación móvil Android real (`CI-603`, `RNF-010`, `RNF-015`, `RNF-111`)

- **Pruebas unitarias (`apps/mobile/`):** `tsc --noEmit` (0 errores) + `mobile-guards.spec.ts` (2/2 passed: `OfflineGuard` + `InactivityGuard` 5 min).
- **Prueba en vivo en emulador Android Studio (`Medium_Phone_API_37.0`, `Android API 37 >= API 30`):**
  - Login real como `enfermeria.samed` contra `apps/api` (`http://10.0.2.2:3000/auth/login`) con almacenamiento en `expo-secure-store`.
  - Sincronización `PN-06` desde PostgreSQL 16: `2` dosis pendientes y `1` alerta `[ATRASADA]` (`evidencias/ENT/EVI-ENT-002_mobile-android-pn06_lb-esp-1.1_2026-12-16.png`).
  - Desactivación de red (`svc wifi/data disable`) en `PN-05`: caché en solo lectura con `lastSyncedAt` y botón bloqueado **`Confirmacion bloqueada sin conexion`** (`evidencias/ENT/EVI-ENT-003_mobile-android-offline-rnf015_lb-esp-1.1_2026-12-16.png`).

---

## 3. Riesgos altos abiertos (`MET-011`)

- Riesgos altos (`P×I >= 12` o `I = 5`) sin mitigación verificada: **`0`** (`evidencias/MET/v1.0.0/security_summary.json`).
