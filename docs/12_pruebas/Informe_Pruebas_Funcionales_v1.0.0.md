# Informe de pruebas funcionales, de aceptación y de compatibilidad Web — SAMed `v1.0.0`

Componente: `apps/web` (`CI-602`) · Versión evaluada: `v1.0.0` (candidato en `develop`, base `8deeddc` + cambios de esta rama) · Fecha: `2026-12-16` · Responsable: `Juan` · Datos 100 % sintéticos

Evidencia literal: `evidencias/PRU/EVI-PRU-001_web-vitest_v1.0.0_2026-12-16.txt` (salida de `npm test -- --run` y `npm run build`). El ID `EVI-PRU-001` lo registra Terry en `Registro_Evidencias.md`.

---

## 1. Resumen

| Verificación | Comando / método | Resultado real |
|---|---|---|
| Pruebas Vitest | `npm test -- --run` en `apps/web` | `3` archivos, `34` pruebas, `34` pasan (cubren `TC-001..030`) |
| Compilación | `npm run build` (`tsc --noEmit` + `vite build`) | Sin errores; `75` módulos transformados |
| Responsive `RNF-009` | Chrome headless a `1366×768` y `360×800` con API simulada | Sin desborde horizontal ni controles fuera de la pantalla en `5` vistas × `2` tamaños |

Las `34` pruebas son más que los `30` casos porque `TC-028` es una prueba parametrizada con `5` variantes (`CA-01..CA-05`).

## 2. Cambio de código necesario para probar `RF-034`

La API y `@samed/shared` ya aceptaban `emergencyOverride` y `emergencyReason`, pero la interfaz Web no los enviaba. Se añadió lo mínimo para poder cubrir `RF-034` en el cliente:

- `apps/web/src/lib/forms.ts`: `prepareAdminister` acepta `emergency` y `emergencyReason`. Con emergencia envía `emergencyOverride: true` y el motivo; sin emergencia no envía ninguno de los dos (así el servidor aplica `RN-001`, caso `E-2`). El mínimo de 10 caracteres lo da el esquema Zod compartido.
- `apps/web/src/lib/administer.ts`: pasa los dos campos.
- `apps/web/src/pages/DosesPage.tsx`: casilla "Emergencia (RF-034)" y campo de motivo; el botón "Administrar (emergencia)" aparece en dosis que no están Dispensadas.

La interfaz solo ayuda: quien decide es el servidor (kit, estado de la prescripción, alergia, dosis máxima, auditoría, alerta).

## 3. Resultados `TC-001..030`

| TC | Qué verifica | Requisito | Archivo | Resultado |
|---|---|---|---|---|
| `TC-001..010` | Validación de formularios: dosis, QR, notas, motivo de rechazo/omisión, ingreso, lote | `RF-018` | `formularios.test.ts` | Pasa |
| `TC-011..012` | Errores de la API: bloqueo, sesión expirada, confirmación manual de interacciones | `RF-019`, `RF-029`, `RF-030`, `RF-036` | `errores-y-acceso.test.tsx` | Pasa |
| `TC-013..019` | Menús y rutas por rol, sin sesión, acceso denegado | `RF-003`, `RNF-002` | `errores-y-acceso.test.tsx` | Pasa |
| `TC-020` | QR vacío no llama a la API | `RF-018`, `CA-05` | `errores-y-acceso.test.tsx` | Pasa |
| `TC-021` | Emergencia con motivo `< 10` caracteres: bloqueada, no llama a la API | `RF-034` `E-3` | `aceptacion-emergencia.test.ts` | Pasa |
| `TC-022` | Motivo vacío o solo espacios: bloqueado | `RF-034` `E-3` | idem | Pasa |
| `TC-023` | Límite: 9 caracteres falla, 10 pasa (sin espacios de los extremos) | `RF-034` `E-3` | idem | Pasa |
| `TC-024` | Emergencia válida envía `emergencyOverride=true` y `emergencyReason` | `RF-034` `E-1` | idem | Pasa |
| `TC-025` | Sin emergencia no se envían los campos de emergencia | `RF-034` `E-2`, `RN-001` | idem | Pasa |
| `TC-026` | Con emergencia, QR vacío o inválido igual se bloquea | `RF-034` `E-6`, `CA-05` | idem | Pasa |
| `TC-027` | Caso feliz: envía QR y notas, devuelve la administración | `CA-00` | idem | Pasa |
| `TC-028` | Se muestra el mensaje del servidor ante estado no validado, alergia, dosis máxima, dosis ya administrada y QR de otro paciente | `CA-01..CA-05` | idem | Pasa (5/5) |
| `TC-029` | Fallo de auditoría (`500`): mensaje con identificador, sin detalle interno | `CA-06`, `RF-019` | idem | Pasa |
| `TC-030` | Rechazos del servidor a una emergencia (estado, kit, `403`) se muestran | `RF-034` `E-4`, `E-5`, `E-8` | idem | Pasa |

Alcance real de `CA-01..CA-06` y `E-4..E-8`: estas pruebas comprueban lo que hace el **cliente** (no llama a la API cuando falta algo, envía lo correcto y muestra el error del servidor). Que la dosis no cambie, se audite o se revierta es del servidor y lo prueban las pruebas de la API (`apps/api/test/`), no este informe.

## 3.1 Cobertura de `RF-034` casos `E-1..E-8` en la Web

| Caso | Cubierto en Web por | Alcance |
|---|---|---|
| `E-1` | `TC-024` | Solo el envío correcto; el registro y la alerta son del servidor |
| `E-2` | `TC-025` | Envío sin los campos de emergencia |
| `E-3` | `TC-021..023` | Completo en el formulario |
| `E-4`, `E-5` | `TC-030` | Solo la visualización del rechazo del servidor |
| `E-6` | `TC-026` (QR) y `TC-028` (alergia, dosis máxima, ya administrada) | Visualización / bloqueo de QR |
| `E-7` | `TC-029` (mismo mecanismo de error `500`) | No se simuló la falla de alerta; lo prueba la API |
| `E-8` | `TC-030` (variante `403`) | La Web no tiene pantalla de revisión retrospectiva |

## 4. Compatibilidad / responsive (`RNF-009`)

Criterio de `Requisitos_v1.md` (propuesto): a `1366×768` y `360×800` px no hay desplazamiento horizontal ni controles inaccesibles.

Método: `apps/web/scripts/verificar_responsive.py` (Playwright `1.63.0`, Google Chrome for Testing `158.0.8127.107` headless, Linux) sobre el build servido con `vite preview`. La API se **simuló** en el navegador (sesión de Enfermería y datos sintéticos); no hubo API viva. Por vista se mide el ancho de desplazamiento del documento y que ningún botón, enlace, campo, etiqueta, título ni celda quede fuera de `0..ancho` de la ventana.

Salida literal:

```
1366x768 login /login docScrollW 1366 bodyScrollW 1366 W 1366 fuera: []
1366x768 dosis /dosis docScrollW 1366 bodyScrollW 1366 W 1366 fuera: []
1366x768 dosis-emergencia /dosis docScrollW 1366 bodyScrollW 1366 W 1366 fuera: []
1366x768 pacientes /pacientes docScrollW 1366 bodyScrollW 1366 W 1366 fuera: []
1366x768 auditoria /auditoria docScrollW 1366 bodyScrollW 1366 W 1366 fuera: []
360x800 login /login docScrollW 360 bodyScrollW 360 W 360 fuera: []
360x800 dosis /dosis docScrollW 360 bodyScrollW 360 W 360 fuera: []
360x800 dosis-emergencia /dosis docScrollW 360 bodyScrollW 360 W 360 fuera: []
360x800 pacientes /pacientes docScrollW 360 bodyScrollW 360 W 360 fuera: []
360x800 auditoria /auditoria docScrollW 360 bodyScrollW 360 W 360 fuera: []
```

Resultado: las `10` combinaciones cumplen. Además se miró una captura de la vista `dosis-emergencia` a `360×800`: el formulario de emergencia se ve completo en una columna. Observación estética menor (no incumple `RNF-009`): la casilla de emergencia se muestra grande y centrada a `360 px`. Las capturas no se guardaron en el repositorio.

## 5. Qué NO se pudo verificar

- **E2E con navegador contra la API viva y PostgreSQL:** no se hizo. Solo hubo API simulada para el responsive; las pruebas Vitest usan funciones simuladas, no HTTP real.
- **Medicamento del kit de emergencia:** la lista sigue en `Sin dato` (`Requisitos_v1.md` §2.2), por lo que `E-5` no se probó con datos reales.
- **`E-7` y `E-8`:** son comportamiento del servidor; aquí solo se prueba cómo la Web muestra el error. No existe pantalla Web para la revisión retrospectiva de Farmacia (`revisarEmergencia`).
- **Otros navegadores y dispositivos:** solo Chrome for Testing `158`. No se probó Firefox, Safari ni un teléfono real; `360×800` fue una ventana emulada.
- **Tamaño de áreas táctiles, lectores de pantalla y accesibilidad:** fuera de lo medido.
- **Valores "propuesto"** (`10` caracteres, `30` min) siguen pendientes de ratificación del CCB (`ACT-005`).
- **Pruebas de componentes con DOM interactivo:** la pantalla `DosesPage` se ejerció solo por el script de responsive (abrir el formulario y marcar la casilla), sin enviar la solicitud.

## 6. Trazabilidad

`TC-001..030`, `RF-018`, `RF-034` (`E-1..E-8`), `CA-00..CA-06`, `RNF-009`, `INC-001`, `EVI-PRU-001` (pendiente de registro por Terry).
