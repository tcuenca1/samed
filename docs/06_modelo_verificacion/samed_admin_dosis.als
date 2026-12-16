/*
 * Modelo formal Alloy 6 — Módulo crítico PN-05 (Administración de dosis)
 * Proyecto: SAMed (Sistema de Administración Segura de Medicamentos)
 * ID: CI-501 · Versión: v1 · Fecha: 2026-12-15 · Responsable: Neyls
 * Alineado 1:1 con Procesos_v1.md §0, Requisitos_v1.md (RN-001..RN-006, RF-032)
 * y Especificacion_Formal_v1.md (INV-001..INV-006).
 */
module samed_admin_dosis

-- Roles del sistema (RF-02 / RF-003)
abstract sig Rol {}
one sig Medico, Farmaceutico, Enfermeria, Administrador, Auditor extends Rol {}

sig Usuario {
  rol: one Rol
}

-- Catálogo de principios activos y medicamentos (datos sintéticos)
sig PrincipioActivo {
  maxDosisDiaria: one Int
}

sig Medicamento {
  principio: one PrincipioActivo
}

-- Pacientes con pulsera QR única y alergias registradas (PN-01 / RN-002 / RN-005)
sig CodigoQR {}

sig Paciente {
  qr: one CodigoQR,
  alergias: set PrincipioActivo
}

-- Estados oficiales separados de Prescripción y Dosis (Procesos_v1.md §0)
abstract sig EstadoPrescripcion {}
one sig Borrador, Prescrita, Validada, Completada, Rechazada, Cancelada, Suspendida extends EstadoPrescripcion {}

abstract sig EstadoDosis {}
one sig Programada, Dispensada, Administrada, Omitida, CanceladaDosis extends EstadoDosis {}

sig Prescripcion {
  paciente: one Paciente,
  medicamento: one Medicamento,
  dosisCantidad: one Int,
  estado: one EstadoPrescripcion,
  prescritoPor: one Usuario,
  validadoPor: lone Usuario
}

sig DosisProgramada {
  prescripcion: one Prescripcion,
  estadoDosis: one EstadoDosis
}

sig Auditoria {
  actor: one Usuario,
  dosisAuditada: one DosisProgramada
}

sig Administracion {
  dosis: one DosisProgramada,
  administradoPor: one Usuario,
  qrEscaneado: one CodigoQR,
  auditoria: one Auditoria
}

-- Dominio base y restricciones estructurales (Modelo_Datos_v1.md)
fact DominioBase {
  -- Dosis y máximos diarios positivos (CHECK > 0; acotados para evitar overflow en 6-bit Int)
  all pa: PrincipioActivo | pa.maxDosisDiaria > 0 and pa.maxDosisDiaria =< 10
  all pr: Prescripcion | pr.dosisCantidad > 0 and pr.dosisCantidad =< 10

  -- QR único por paciente (UNIQUE patients.qr_code)
  all disj p1, p2: Paciente | p1.qr != p2.qr

  -- Roles en prescripción y separación de funciones en validación (PN-02, PN-03, RF-032)
  all pr: Prescripcion {
    pr.prescritoPor.rol = Medico
    some pr.validadoPor implies (
      pr.validadoPor.rol = Farmaceutico and
      pr.validadoPor != pr.prescritoPor
    )
    pr.estado in Validada + Completada + Suspendida implies some pr.validadoPor
    pr.estado in Borrador + Prescrita implies no pr.validadoPor
  }

  -- Solo existen dosis para prescripciones que pasaron por validación
  all d: DosisProgramada |
    d.prescripcion.estado in Validada + Completada + Suspendida

  -- Si una prescripción está Suspendida, ninguna dosis pendiente queda Programada/Dispensada (RF-016)
  all d: DosisProgramada |
    d.prescripcion.estado = Suspendida implies d.estadoDosis in Administrada + Omitida + CanceladaDosis

  -- Una prescripción Completada no tiene dosis Programadas ni Dispensadas pendientes
  all d: DosisProgramada |
    d.prescripcion.estado = Completada implies d.estadoDosis in Administrada + Omitida + CanceladaDosis
}

-- INV-001 (RN-001): Solo se administra una prescripción Validada (o Completada tras su última dosis)
-- y por un usuario con rol Enfermería.
fact INV_001_SoloPrescripcionValidada {
  all a: Administracion {
    a.dosis.prescripcion.estado in Validada + Completada
    a.dosis.estadoDosis = Administrada
    a.administradoPor.rol = Enfermeria
  }
}

-- INV-002 (RN-002): No se administra si el paciente tiene alergia al principio activo.
fact INV_002_SinAlergia {
  all a: Administracion |
    a.dosis.prescripcion.medicamento.principio not in a.dosis.prescripcion.paciente.alergias
}

-- INV-003 (RN-003): La suma diaria administrada por paciente y principio activo no supera el máximo diario.
fact INV_003_DosisMaximaDiaria {
  all p: Paciente, pa: PrincipioActivo |
    let admins = { a: Administracion |
      a.dosis.prescripcion.paciente = p and
      a.dosis.prescripcion.medicamento.principio = pa
    } |
    (sum a: admins | a.dosis.prescripcion.dosisCantidad) =< pa.maxDosisDiaria
}

-- INV-004 (RN-004): Una dosis programada tiene a lo sumo una administración (UNIQUE scheduled_dose_id).
fact INV_004_NoDobleAdministracion {
  all d: DosisProgramada {
    lone a: Administracion | a.dosis = d
    d.estadoDosis = Administrada iff (some a: Administracion | a.dosis = d)
  }
}

-- INV-005 (RN-005): El QR escaneado coincide exactamente con la pulsera del paciente de la dosis.
fact INV_005_VerificacionQR {
  all a: Administracion |
    a.qrEscaneado = a.dosis.prescripcion.paciente.qr
}

-- INV-006 (RN-006): Toda administración tiene un registro de auditoría único y consistente en la misma transacción.
fact INV_006_AuditoriaObligatoria {
  all a: Administracion {
    a.auditoria.dosisAuditada = a.dosis
    a.auditoria.actor = a.administradoPor
  }
  all disj a1, a2: Administracion | a1.auditoria != a2.auditoria
}

-- ============================================================================
-- PROPIEDADES A VERIFICAR (PRO-001 a PRO-006)
-- ============================================================================

-- PRO-001: Ninguna administración ocurre sin prescripción válida (Validada/Completada) ni sin rol Enfermería.
assert PRO_001_NoAdminSinValidada {
  all a: Administracion |
    a.dosis.prescripcion.estado in Validada + Completada and
    a.administradoPor.rol = Enfermeria
}

-- PRO-002: Ninguna administración ocurre sobre un paciente alérgico al principio activo.
assert PRO_002_NoAdminConAlergia {
  no a: Administracion |
    a.dosis.prescripcion.medicamento.principio in a.dosis.prescripcion.paciente.alergias
}

-- PRO-003: Ningún paciente supera la dosis máxima diaria de un principio activo.
assert PRO_003_NoExcedeDosisMaxima {
  all p: Paciente, pa: PrincipioActivo |
    let admins = { a: Administracion |
      a.dosis.prescripcion.paciente = p and
      a.dosis.prescripcion.medicamento.principio = pa
    } |
    (sum a: admins | a.dosis.prescripcion.dosisCantidad) =< pa.maxDosisDiaria
}

-- PRO-004: Nunca existen dos administraciones distintas para la misma dosis programada.
assert PRO_004_UnicidadAdministracion {
  no disj a1, a2: Administracion | a1.dosis = a2.dosis
}

-- PRO-005: Toda administración tiene QR del paciente correcto y auditoría única consistente.
assert PRO_005_QRyAuditoriaObligatorios {
  all a: Administracion |
    a.qrEscaneado = a.dosis.prescripcion.paciente.qr and
    one a.auditoria and
    a.auditoria.dosisAuditada = a.dosis and
    a.auditoria.actor = a.administradoPor
}

-- PRO-006: Prescripciones no validadas o rechazadas/canceladas nunca tienen dosis administradas,
-- y ningún médico auto-valida su propia prescripción (RF-032).
assert PRO_006_EstadosBloqueadosYSeparacionFunciones {
  (no d: DosisProgramada |
    d.estadoDosis = Administrada and
    d.prescripcion.estado in Borrador + Prescrita + Rechazada + Cancelada)
  and
  (no pr: Prescripcion | some pr.validadoPor and pr.validadoPor = pr.prescritoPor)
}

-- Predicado de satisfacibilidad: demuestra que existen escenarios clínicos válidos no vacíos
-- (evita vacuidad por sobre-restricción).
pred escenarioValido {
  some a: Administracion | a.dosis.prescripcion.estado = Validada
  some p: Paciente | some p.alergias
  some pr: Prescripcion | pr.estado = Rechazada
}

run escenarioValido for 5 but 6 Int
check PRO_001_NoAdminSinValidada for 6 but 6 Int
check PRO_002_NoAdminConAlergia for 6 but 6 Int
check PRO_003_NoExcedeDosisMaxima for 6 but 6 Int
check PRO_004_UnicidadAdministracion for 6 but 6 Int
check PRO_005_QRyAuditoriaObligatorios for 6 but 6 Int
check PRO_006_EstadosBloqueadosYSeparacionFunciones for 6 but 6 Int
