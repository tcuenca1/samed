# Expediente de verificación formal v2 — Incidente `INC-001` (`RF-034`)

ID: `CI-502` · Versión: `v2` · Fecha: `2026-12-15` · Responsable: `Neyls` · Estado: `Verificado` · Herramienta: `Alloy 6.2.0` (`OpenJDK 17.0.21.1`) · Evidencia literal: `evidencias/MOD/EVI-MOD-002_alloy-inc001_develop_2026-12-15.txt`

Fuentes: `docs/06_modelo_verificacion/samed_admin_dosis_v2.als` (`CI-501` v2), `docs/05_especificacion/Especificacion_Formal_v2.md` (`CI-402` v2), `docs/09_cambios/INC-001/Informe_INC-001_v1.md` (`CI-814`).

---

## 1. Objetivo de la verificación v2

Demostrar formalmente mediante **Alloy 6.2.0** (no por opinión, Enunciado §6):
1. Que el requisito nuevo crudo (`RF-034-crudo`) **contradice** a `INV-001` original (`UNSAT` en conjunción y **contraejemplo real `SAT`** en `check PRO-001` original).
2. Que la versión acotada aprobada (`INV-001v2` + `INV-007`) **coexiste sin contradicciones** con `INV-002..INV-006` (`UNSAT` en las 7 propiedades) y es **no vacua** (`SAT` en escenario con flujo estándar + emergencia + alergias).

---

## 2. Resultados reales de ejecución (`EVI-MOD-002`)

Comando ejecutado:
```text
java -jar C:\Tools\alloy\org.alloytools.alloy.dist.jar exec -f -o <outDir> docs/06_modelo_verificacion/samed_admin_dosis_v2.als
```

| # | Comando Alloy 6 | Alcance | Resultado literal | Interpretación formal |
|---|---|---|---|---|
| `00` | `run exp1_contradiccionDirectaV1` | `for 5 but 6 Int` | **`UNSAT`** | **Contradicción directa demostrada:** ningún estado satisface simultáneamente `INV-001` original (`Validada + Completada`) y `RF-034-crudo` (`Prescrita`). |
| `01` | `check exp2_PRO_001_Original_ChocaConEmergencia` | `for 6 but 6 Int` | **`1/1 SAT`** | **Contraejemplo real encontrado:** al existir una administración de emergencia sobre `Prescrita`, `PRO-001` original falla con contraejemplo explícito. |
| `02` | `check PRO_001v2_DisyuncionControlada` | `for 6 but 6 Int` | **`UNSAT`** | 0 contraejemplos: toda administración cumple rama estándar (`Validada/Completada`) o rama emergencia acotada (`Prescrita + kit + motivo`). |
| `03` | `check PRO_002_NoAdminConAlergia` | `for 6 but 6 Int` | **`UNSAT`** | 0 contraejemplos: `INV-002` (alergia) permanece innegociable incluso en emergencia. |
| `04` | `check PRO_003_NoExcedeDosisMaxima` | `for 6 but 6 Int` | **`UNSAT`** | 0 contraejemplos: `INV-003` (dosis máxima 24 h) incluye administraciones de emergencia. |
| `05` | `check PRO_004_UnicidadAdministracion` | `for 6 but 6 Int` | **`UNSAT`** | 0 contraejemplos: `INV-004` (no doble administración) intacto. |
| `06` | `check PRO_005_QRyAuditoriaObligatorios` | `for 6 but 6 Int` | **`UNSAT`** | 0 contraejemplos: `INV-005` (QR) e `INV-006` (auditoría atómica) intactos. |
| `07` | `check PRO_006v2_EstadosBloqueadosYSeparacionFunciones` | `for 6 but 6 Int` | **`UNSAT`** | 0 contraejemplos: `Borrador`, `Rechazada` y `Cancelada` siguen bloqueados; separación de funciones `RF-032` intacta. |
| `08` | `check PRO_007_EmergenciaConMotivoKitYAlerta` | `for 6 but 6 Int` | **`UNSAT`** | 0 contraejemplos: toda emergencia exige motivo, kit de emergencia, auditoría de emergencia y alerta retrospectiva a Farmacia (`INV-007`). |
| `09` | `run exp4_escenarioEmergenciaCoexiste` | `for 5 but 6 Int` | **`1/1 SAT`** | **No vacuidad demostrada:** existe un estado válido no vacío donde coexisten una administración estándar, una de emergencia y pacientes con alergias. |

---

## 3. Conclusión técnica

Queda demostrado formalmente por Alloy 6.2.0 (`EVI-MOD-002`) que `RF-034` sin acotar es incompatible con `INV-001`, y que la reformulación `INV-001v2` + `INV-007` preserva el 100 % de los invariantes de seguridad del paciente (`INV-002..INV-006`).
