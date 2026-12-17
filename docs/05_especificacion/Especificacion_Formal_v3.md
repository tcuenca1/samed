# Especificación formal v3 de los requisitos críticos de SAMed (tras `RFC-001` — MFA)

ID: `CI-402` · Versión: `v3` · Fecha: `2026-12-16` · Dueño: Juan · Estado: `En trabajo` (`rfc/RFC-001-mfa` → `v1.1.0`) · Datos 100 % sintéticos

Evoluciona `Especificacion_Formal_v2.md` (`lb-esp-1.1` / `v1.0.0`, que no se modifica) incorporando el requisito transversal **`RF-038` / `RFC-001`** (*autenticación multifactor en todas las operaciones críticas manteniendo compatibilidad de sesiones y disponibilidad*). Conserva **sin cambios** `ESP-001v2` a `ESP-007` (`INV-001v2` a `INV-007`) y añade **`ESP-008` / `INV-008`**.

> **Corrección de ID (`ERR-008`, Etapa 8):** esta especificación citó primero `RF-037` para la MFA, pero `RF-037` es el servicio `GET /health` (`Requisitos_v1.md`, `RNF-004`/`RNF-005`). El requisito de MFA de `RFC-001` es **`RF-038`**. Solo cambia la cita; el contenido de `ESP-008` / `INV-008` es el mismo y `ESP-001v2..ESP-007` no se tocan.


---

## 1. Qué cambia de v2 a v3

| Elemento | v2 (`v1.0.0`) | v3 (`v1.1.0` tras `RFC-001`) | Cambio |
|---|---|---|---|
| `ESP-001v2`..`ESP-007` (`INV-001v2`..`INV-007`) | Vigentes | Idénticas | **Sin cambios** |
| `ESP-008` / `INV-008` (`RF-038`, `RFC-001`) | No existía | Toda operación crítica exige *step-up* MFA vigente (`mfaVerificado = True`) | **Nuevo** |
| Precondición común `P0` de operaciones críticas | `u.activo ∧ sesión vigente ∧ rol autorizado` | `P0_v3 ≡ P0 ∧ mfaVigente(sesión, t)` | **Extendida** |
| Operaciones críticas cubiertas | `administrarDosis`, `administrarEmergencia` | Las 5 operaciones críticas transversales: `administrar` (`STD` y `EMER`), `validarPrescripcion`, `dispensarDosis`, `suspenderPrescripcion`, `gestionarUsuarios` | **Ampliado** |
| Operaciones no críticas (consultas, login, alertas, reportes) | `sesión vigente` | Idénticas (sesiones `v1.0.0` 100 % compatibles sin expulsión) | **Sin cambios** |
| Motivos de rechazo | v2 | v2 + `MFA_REQUIRED` (`403`), `MFA_INVALID_CODE` (`401`), `MFA_LOCKED` (`429`) | Se agregan 3 |

---

## 2. Estados y funciones nuevos para MFA (*step-up*)

Se agregan sobre los estados de v1/v2:
- `Sesión(s)`: registro persistente `refresh_tokens` asociado a un `jti` de JWT HS256 (`s.userId`, `s.expiresAt`, `s.revokedAt`, `s.mfaVerifiedAt`).
- `TTL_MFA`: ventana de vigencia del *step-up* MFA (`900 s = 15 min` por defecto).
- `mfaVigente(s, t) ≡ (s.mfaVerifiedAt ≠ ∅) ∧ (t - s.mfaVerifiedAt ≤ TTL_MFA)`.
- `mfaHabilitado(u) ≡ u.mfa_enabled = true ∧ u.mfa_secret ≠ ∅`.
- `bloqueadoMfa(u, t) ≡ u.mfa_locked_until ≠ ∅ ∧ u.mfa_locked_until > t`.
- `codigoValido(u, c, t) ≡ totpValidoRFC6238(u.mfa_secret, c, t, ±1) ∨ hash(c) ∈ u.mfa_backup_codes_hash`.

### Operación de elevación de sesión (*step-up*)

```
verificarMfa(s, c, t) → Exito(mfaVerifiedUntil) | Rechazo(motivo)
```
- **Precondición:** `s` es una sesión activa y no revocada (`s.revokedAt = ∅ ∧ s.expiresAt > t`), `u = s.user` activo, `mfaHabilitado(u)`, `¬bloqueadoMfa(u, t)` y `codigoValido(u, c, t)`.
- **Postcondición de éxito:** `s'.mfaVerifiedAt = t`, `u'.mfa_failed_attempts = 0`, `u'.mfa_locked_until = ∅`; si `c` era un código de respaldo, `hash(c)` se elimina atómicamente de `u'.mfa_backup_codes_hash`; se inserta `AuditLog(AUTH_MFA_VERIFY, EXITO)`. **El JWT existente no se revoca ni cambia.**
- **Postcondición de rechazo:**
  - `bloqueadoMfa(u, t) ⇒ Rechazo(MFA_LOCKED, 429)` + `AuditLog(AUTH_MFA_LOCKOUT, BLOQUEADO)`.
  - `¬codigoValido(u, c, t) ⇒ u'.mfa_failed_attempts = u.mfa_failed_attempts + 1` (si llega a `5`, fija `mfa_locked_until = t + 15 min`) + `Rechazo(MFA_INVALID_CODE, 401)` + `AuditLog(AUTH_MFA_VERIFY, BLOQUEADO)`.

---

## 3. `ESP-008` / `INV-008` — Autenticación multifactor obligatoria en operaciones críticas (`RF-038`, `RFC-001`)

- **Requisito y trazabilidad:** `RFC-001`, `RF-038`, `RNF-113`, `RSK-016`, `RSK-017`, `RSK-018`, `CTL-016..CTL-018`.
- **Operaciones protegidas (`OpCritica`):**
  1. `POST /doses/:doseId/administer` (`ENFERMERIA`, `STD` y `EMER` `RF-034`)
  2. `POST /prescriptions/:id/validate` (`FARMACEUTICO`, `PN-03`)
  3. `POST /pharmacy/doses/:doseId/dispense` (`FARMACEUTICO`, `PN-04`)
  4. `POST /prescriptions/:id/suspend` (`MEDICO`)
  5. `POST /users` y `PATCH /users/:id/status` (`ADMINISTRADOR`)
- **Precondición `PRE-008`:** para toda ejecución de `op ∈ OpCritica` en el instante `t` con sesión `s`, debe cumplirse `mfaVigente(s, t)`.
- **Postcondición de rechazo:** `¬PRE-008 ⇒ Rechazo(MFA_REQUIRED, 403) ∧ estadoDeDominioIntacto ∧ s'.revokedAt = ∅ ∧ AuditLog(MFA_STEPUP_REQUIRED, BLOQUEADO)`. La sesión existente **no se revoca** y sigue habilitada para consultas no críticas y para invocar `verificarMfa(s, c, t)`.
- **Invariante `INV-008`:**
  - (a) `∀ a ∈ Adm: a.mfaVerificado = True` (vale tanto para `STD(a)` como para `EMER(a)`).
  - (b) `∀ a ∈ Adm: a.auditoria.mfaVerificado = True`.
  - (c) Toda ejecución exitosa de cualquier `op ∈ OpCritica` ocurrió con una sesión `s` tal que `mfaVigente(s, t) = True`.
- **Compatibilidad de sesiones y disponibilidad (`RNF-113`):**
  - Las operaciones no críticas (`GET /health`, `GET /doses/pending`, `GET /alerts`, `GET /patients`, etc.) **no** evalúan `PRE-008` y continúan respondiendo con sesiones emitidas en `v1.0.0`.
  - `verificarMfa` y `MfaGuard` no invocan ningún servicio de red externo.

---

## 4. Correspondencia con el modelo formal Alloy 6 v3

`samed_admin_dosis_v3.als` (`CI-501` v3) añade `mfaVerificado: one Bool` a `Administracion` y `Auditoria`, formaliza `INV-008` en `fact INV_008_MfaObligatorio`, verifica `PRO_008_MfaObligatorioEnCriticas` (`UNSAT` esperado) y demuestra mediante `exp5_coexistenciaConMfa` (`SAT` esperado) que el modelo sigue siendo no vacuo y compatible con `STD` y `EMER`.
