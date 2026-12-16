# Expediente de verificación del modelo formal — SAMed (`PN-05`)

ID: `CI-502` · Versión: `v1` · Fecha: `2026-12-15` · Responsable: Neyls (Equipo de Verificación) · Estado: `Propuesto` (entra en `lb-esp-1.0`)

Fuentes: `docs/06_modelo_verificacion/samed_admin_dosis.als` (`CI-501`), `docs/01_sistema/Requisitos_v1.md` (`CI-102`), `docs/01_sistema/Procesos_v1.md` (`CI-103`), `docs/01_sistema/Modelo_Datos_v1.md` (`CI-105`), `evidencias/MOD/EVI-MOD-001_alloy-pn05_develop_2026-12-15.txt`.

---

## 1. Ambiente y comando de verificación

- **Herramienta:** Alloy Analyzer **6.2.0** (`org.alloytools.alloy.dist.jar`)
- **Runtime:** OpenJDK `17.0.21.1` (Windows)
- **Modelo verificado:** `docs/06_modelo_verificacion/samed_admin_dosis.als` (`CI-501`, v1)
- **Alcance (`scope`):** `for 6 but 6 Int` para las 6 aserciones `check`; `for 5 but 6 Int` para `run escenarioValido`.
- **Comando reproducible:**
  ```bash
  java -jar C:\Tools\alloy\org.alloytools.alloy.dist.jar exec -f -o <carpeta_salida> docs/06_modelo_verificacion/samed_admin_dosis.als
  ```
- **Evidencia literal:** `evidencias/MOD/EVI-MOD-001_alloy-pn05_develop_2026-12-15.txt` (`EVI-MOD-001`).

---

## 2. Análisis de estados del modelo (`Procesos_v1.md` §0)

| Categoría | Estados / Configuraciones | Comportamiento verificado en `samed_admin_dosis.als` |
|---|---|---|
| **Estados válidos y alcanzables** | Prescripción `Validada` / `Completada` con dosis `Administrada` por `Enfermeria`, QR coincidente, sin alergia, acumulado ≤ máximo diario y `Auditoria` 1:1; prescripción `Rechazada`; pacientes con alergias activas. | Verificado mediante `run escenarioValido for 5 but 6 Int` → **`SAT` (1/1, instancia encontrada)**. Descarta sobre-restricción o vacuidad del modelo. |
| **Estados inválidos bloqueados** | Administración sobre prescripción `Borrador`/`Prescrita`/`Rechazada`/`Cancelada`; administración a paciente alérgico; acumulado > `maxDosisDiaria`; doble administración sobre la misma `DosisProgramada`; QR ajeno; administración sin `Auditoria`; auto-validación farmacéutica (`RF-032`). | Verificados mediante `check PRO_001` a `check PRO_006` (`for 6 but 6 Int`) → **`UNSAT` (0 contraejemplos)**. |
| **Estados inaccesibles** | Dosis `Programada` o `Dispensada` bajo una prescripción en `Borrador`, `Prescrita`, `Rechazada`, `Cancelada`, `Suspendida` o `Completada`. | Bloqueados por `fact DominioBase` y cubiertos por `PRO-006`. |
| **Contradicciones en v1** | Ninguna detectada en `v1`. | El escenario de acceso de emergencia sin validación farmacéutica (`INC-001`) queda reservado para la versión `v2` del modelo (`samed_admin_dosis_v2.als`) para demostrar formalmente el contraejemplo contra `INV-001`. |

---

## 3. Matriz obligatoria: Requisito → Propiedad → Verificación → Resultado → Evidencia

| Requisito / Regla | Invariante (`ESP` / `INV`) | Propiedad (`PRO`) | Comando de verificación Alloy 6.2.0 | Alcance (`scope`) | Resultado real | Evidencia |
|---|---|---|---|---|---|---|
| `RF-014`, `RF-003`, `RN-001` | `ESP-001` / `INV-001` | `PRO-001`: Ninguna `Administracion` ocurre sin prescripción `Validada`/`Completada` ni sin actor `Enfermeria` | `check PRO_001_NoAdminSinValidada` | `for 6 but 6 Int` | **Verificada (`UNSAT` — 0 contraejemplos)** | `EVI-MOD-001` |
| `RF-007`, `RF-010`, `RF-014`, `RN-002` | `ESP-002` / `INV-002` | `PRO-002`: Ninguna `Administracion` ocurre sobre un paciente con alergia al principio activo | `check PRO_002_NoAdminConAlergia` | `for 6 but 6 Int` | **Verificada (`UNSAT` — 0 contraejemplos)** | `EVI-MOD-001` |
| `RF-010`, `RF-014`, `RN-003` | `ESP-003` / `INV-003` | `PRO-003`: La suma diaria administrada por paciente y principio activo nunca supera `maxDosisDiaria` | `check PRO_003_NoExcedeDosisMaxima` | `for 6 but 6 Int` | **Verificada (`UNSAT` — 0 contraejemplos)** | `EVI-MOD-001` |
| `RF-014`, `RNF-003`, `RN-004` | `ESP-004` / `INV-004` | `PRO-004`: Nunca existen dos `Administracion` distintas para la misma `DosisProgramada` (`UNIQUE`) | `check PRO_004_UnicidadAdministracion` | `for 6 but 6 Int` | **Verificada (`UNSAT` — 0 contraejemplos)** | `EVI-MOD-001` |
| `RF-014`, `RF-020`, `RF-021`, `RN-005`, `RN-006` | `ESP-005`, `ESP-006` / `INV-005`, `INV-006` | `PRO-005`: Toda `Administracion` tiene `qrEscaneado = paciente.qr` y registro `Auditoria` único consistente | `check PRO_005_QRyAuditoriaObligatorios` | `for 6 but 6 Int` | **Verificada (`UNSAT` — 0 contraejemplos)** | `EVI-MOD-001` |
| `RF-009`, `RF-016`, `RF-032`, `RN-001` | `ESP-001` / `INV-001` | `PRO-006`: Prescripciones `Borrador`/`Prescrita`/`Rechazada`/`Cancelada` nunca tienen dosis `Administrada` y ningún médico auto-valida su prescripción | `check PRO_006_EstadosBloqueadosYSeparacionFunciones` | `for 6 but 6 Int` | **Verificada (`UNSAT` — 0 contraejemplos)** | `EVI-MOD-001` |
| Satisfacibilidad global (`PN-05`) | `INV-001`..`INV-006` | No vacuidad del modelo | `run escenarioValido` | `for 5 but 6 Int` | **Satisfacible (`SAT` — 1/1 instancia válida)** | `EVI-MOD-001` |

---

## 4. Correspondencia con restricciones físicas en PostgreSQL (`Modelo_Datos_v1.md`)

- `PRO-001` / `INV-001` ↔ Verificación transaccional de `prescription.status = 'VALIDADA'` y `scheduled_dose.status = 'DISPENSADA'`.
- `PRO-002` / `INV-002` ↔ Índice `(patient_id, active_ingredient)` en `allergies` + validación en servidor.
- `PRO-003` / `INV-003` ↔ `CHECK (dose_mg > 0)`, `CHECK (max_daily_dose_mg > 0)` + consulta agregada de 24 h.
- `PRO-004` / `INV-004` ↔ `UNIQUE (scheduled_dose_id)` en `dose_administrations` + `SELECT ... FOR UPDATE`.
- `PRO-005` / `INV-005`, `INV-006` ↔ `UNIQUE (qr_code)` en `patients` + `audit_log_id NOT NULL` FK en `dose_administrations` dentro de `prisma.$transaction`.
- `PRO-006` / `RF-032` ↔ `CHECK (validated_by_id IS NULL OR validated_by_id <> prescribed_by_id)` en `prescriptions`.

## 5. Alcance y qué no se verificó
- Alloy realiza verificación acotada (*bounded model checking*) hasta el alcance declarado (`for 6 but 6 Int`, enteros acotados `1..10` para evitar desbordamiento de 6 bits); no equivale a una demostración ilimitada en lógica de primer orden.
- La correspondencia final 1:1 contra el texto de `Especificacion_Formal_v1.md` (`CI-402`) se auditará al fusionar el PR de Juan antes de emitir `lb-esp-1.0`.
