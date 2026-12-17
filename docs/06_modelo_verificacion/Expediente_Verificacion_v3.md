# Expediente de verificación formal v3 — SAMed (tras `RFC-001` MFA)

ID: `CI-502` · Versión: `v3` · Fecha: `2026-12-16` · Responsable: Neyls · Estado: Verificado (`EVI-MOD-003`)

## 1. Modelo y entorno de verificación

- **Modelo:** `docs/06_modelo_verificacion/samed_admin_dosis_v3.als` (`CI-501` v3)
- **Especificación alineada:** `docs/05_especificacion/Especificacion_Formal_v3.md` (`CI-402` v3)
- **Herramienta:** Alloy Analyzer `6.2.0` sobre OpenJDK 17 (`java -jar C:\Tools\alloy\org.alloytools.alloy.dist.jar exec -f`)
- **Alcance:** `for 6 but 6 Int` para `check` (`PRO_001v2..PRO_008`), `for 5 but 6 Int` para `run` (`exp5`, `exp6`).
- **Evidencia literal:** `evidencias/MOD/EVI-MOD-003_alloy-rfc001_v1.1.0_2026-12-16.txt`

## 2. Resultados de verificación (`10/10` comandos conformes)

| # | Comando | Tipo | Propiedad / Invariante | Resultado real | Interpretación |
|---|---|---|---|---|---|
| 00 | `PRO_001v2_DisyuncionControlada` | `check` | `INV-001v2` | `UNSAT` | 0 contraejemplos (STD y EMER se mantienen intactos) |
| 01 | `PRO_002_NoAdminConAlergia` | `check` | `INV-002` | `UNSAT` | 0 contraejemplos |
| 02 | `PRO_003_NoExcedeDosisMaxima` | `check` | `INV-003` | `UNSAT` | 0 contraejemplos |
| 03 | `PRO_004_UnicidadAdministracion` | `check` | `INV-004` | `UNSAT` | 0 contraejemplos |
| 04 | `PRO_005_QRyAuditoriaObligatorios` | `check` | `INV-005`, `INV-006` | `UNSAT` | 0 contraejemplos |
| 05 | `PRO_006v2_EstadosBloqueadosYSeparacionFunciones` | `check` | `INV-001v2`, `RF-032` | `UNSAT` | 0 contraejemplos |
| 06 | `PRO_007_EmergenciaConMotivoKitYAlerta` | `check` | `INV-007` | `UNSAT` | 0 contraejemplos |
| 07 | `PRO_008_MfaObligatorioEnCriticas` | `check` | `INV-008` (`RFC-001`) | `UNSAT` | 0 contraejemplos: toda administración (`STD` y `EMER`) y su auditoría llevan `mfaVerificado = True` |
| 08 | `exp5_adminSinMfaImposible` | `run` | Negación de `INV-008` | `UNSAT` | No existe ningún estado alcanzable con administración sin MFA |
| 09 | `exp6_coexistenciaConMfa` | `run` | No vacuidad v3 | `1/1 SAT` | Demostrado que el modelo no es contradictorio: `STD`, `EMER` y alergias coexisten con `mfaVerificado = True` |

## 3. Conclusión técnica

La incorporación de `RFC-001` (`INV-008`) no introduce contradicciones con las 7 propiedades previamente verificadas en `v1.0.0` (`PRO_001v2..PRO_007`), garantiza formalmente que ninguna administración estándar o de emergencia puede ocurrir sin `mfaVerificado = True`, y preserva la no vacuidad del modelo (`exp6` = `SAT`).
