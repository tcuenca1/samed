/*
 * Modelo formal Alloy 6 — Módulo crítico PN-05 v3 (con INC-001/RF-034 + RFC-001/MFA)
 * Proyecto: SAMed (Sistema de Administración Segura de Medicamentos)
 * ID: CI-501 (v3) · Fecha: 2026-12-16 · Responsable: Neyls
 * Alineado 1:1 con Especificacion_Formal_v3.md (INV-001v2..INV-007, INV-008)
 * y RFC-001 (MFA obligatorio en operaciones críticas, estándar y emergencia).
 */
module samed_admin_dosis_v3

-- Roles del sistema (RF-003)
abstract sig Rol {}
one sig Medico, Farmaceutico, Enfermeria, Administrador, Auditor extends Rol {}

sig Usuario {
  rol: one Rol
}

-- Catálogo de principios activos y medicamentos (con bandera de kit de emergencia RF-034)
sig PrincipioActivo {
  maxDosisDiaria: one Int
}

sig Medicamento {
  principio: one PrincipioActivo,
  enKitEmergencia: one Bool
}

abstract sig Bool {}
one sig True, False extends Bool {}

-- Pacientes con pulsera QR única y alergias registradas (RN-002, RN-005)
sig CodigoQR {}

sig Paciente {
  qr: one CodigoQR,
  alergias: set PrincipioActivo
}

-- Estados oficiales separados de Prescripción y Dosis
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
  dosisAuditada: one DosisProgramada,
  esEmergencia: one Bool,
  mfaVerificado: one Bool
}

-- Alerta de validación retrospectiva a Farmacia <= 30 min (ESP-007 / INV-007)
sig AlertaFarmacia {
  dosisAlertada: one DosisProgramada,
  notificaFarmacia: one Bool
}

sig MotivoEmergencia {}

sig Administracion {
  dosis: one DosisProgramada,
  administradoPor: one Usuario,
  qrEscaneado: one CodigoQR,
  auditoria: one Auditoria,
  esEmergencia: one Bool,
  motivoEmergencia: lone MotivoEmergencia,
  alertaRetrospectiva: lone AlertaFarmacia,
  mfaVerificado: one Bool
}

-- Dominio base v3
fact DominioBaseV3 {
  all pa: PrincipioActivo | pa.maxDosisDiaria > 0 and pa.maxDosisDiaria =< 10
  all pr: Prescripcion | pr.dosisCantidad > 0 and pr.dosisCantidad =< 10
  all disj p1, p2: Paciente | p1.qr != p2.qr

  all pr: Prescripcion {
    pr.prescritoPor.rol = Medico
    some pr.validadoPor implies (
      pr.validadoPor.rol = Farmaceutico and
      pr.validadoPor != pr.prescritoPor
    )
    pr.estado in Validada + Completada + Suspendida implies some pr.validadoPor
    pr.estado in Borrador + Prescrita implies no pr.validadoPor
  }

  all d: DosisProgramada |
    d.prescripcion.estado in Prescrita + Validada + Completada + Suspendida

  all d: DosisProgramada |
    d.prescripcion.estado = Suspendida implies d.estadoDosis in Administrada + Omitida + CanceladaDosis

  all d: DosisProgramada |
    d.prescripcion.estado = Completada implies d.estadoDosis in Administrada + Omitida + CanceladaDosis
}

-- INV-001v2 (Disyunción controlada: flujo estándar STD o flujo de emergencia acotado EMER)
fact INV_001v2_DisyuncionControlada {
  all a: Administracion {
    a.dosis.estadoDosis = Administrada
    a.administradoPor.rol = Enfermeria
    (
      (
        a.esEmergencia = False and
        a.dosis.prescripcion.estado in Validada + Completada and
        no a.motivoEmergencia and
        no a.alertaRetrospectiva
      )
      or
      (
        a.esEmergencia = True and
        a.dosis.prescripcion.estado = Prescrita and
        a.dosis.prescripcion.medicamento.enKitEmergencia = True and
        some a.motivoEmergencia and
        some a.alertaRetrospectiva
      )
    )
  }
}

-- INV-002 (RN-002): Innegociable incluso en emergencia
fact INV_002_SinAlergia {
  all a: Administracion |
    a.dosis.prescripcion.medicamento.principio not in a.dosis.prescripcion.paciente.alergias
}

-- INV-003 (RN-003): Innegociable incluso en emergencia
fact INV_003_DosisMaximaDiaria {
  all p: Paciente, pa: PrincipioActivo |
    let admins = { a: Administracion |
      a.dosis.prescripcion.paciente = p and
      a.dosis.prescripcion.medicamento.principio = pa
    } |
    (sum a: admins | a.dosis.prescripcion.dosisCantidad) =< pa.maxDosisDiaria
}

-- INV-004 (RN-004): Unicidad estricta
fact INV_004_NoDobleAdministracion {
  all d: DosisProgramada {
    lone a: Administracion | a.dosis = d
    d.estadoDosis = Administrada iff (some a: Administracion | a.dosis = d)
  }
}

-- INV-005 (RN-005): QR exacto del paciente
fact INV_005_VerificacionQR {
  all a: Administracion |
    a.qrEscaneado = a.dosis.prescripcion.paciente.qr
}

-- INV-006 (RN-006): Auditoría atómica obligatoria
fact INV_006_AuditoriaObligatoria {
  all a: Administracion {
    a.auditoria.dosisAuditada = a.dosis
    a.auditoria.actor = a.administradoPor
    a.auditoria.esEmergencia = a.esEmergencia
    a.auditoria.mfaVerificado = a.mfaVerificado
  }
  all disj a1, a2: Administracion | a1.auditoria != a2.auditoria
}

-- INV-007 (ESP-007): Toda administración de emergencia genera alerta obligatoria a Farmacia
fact INV_007_AlertaRetrospectivaFarmacia {
  all a: Administracion |
    a.esEmergencia = True implies (
      one a.alertaRetrospectiva and
      a.alertaRetrospectiva.dosisAlertada = a.dosis and
      a.alertaRetrospectiva.notificaFarmacia = True
    )
}

-- INV-008 (ESP-008 / RFC-001): Toda administración (estándar o emergencia) exige step-up MFA vigente
fact INV_008_MfaObligatorio {
  all a: Administracion |
    a.mfaVerificado = True
}

-- ============================================================================
-- PROPIEDADES DE VERIFICACIÓN FORMAL v3 (RFC-001 / EVI-MOD-003)
-- ============================================================================

assert PRO_001v2_DisyuncionControlada {
  all a: Administracion |
    a.administradoPor.rol = Enfermeria and (
      (a.esEmergencia = False and a.dosis.prescripcion.estado in Validada + Completada)
      or
      (a.esEmergencia = True and a.dosis.prescripcion.estado = Prescrita and
       a.dosis.prescripcion.medicamento.enKitEmergencia = True and some a.motivoEmergencia)
    )
}

assert PRO_002_NoAdminConAlergia {
  no a: Administracion |
    a.dosis.prescripcion.medicamento.principio in a.dosis.prescripcion.paciente.alergias
}

assert PRO_003_NoExcedeDosisMaxima {
  all p: Paciente, pa: PrincipioActivo |
    let admins = { a: Administracion |
      a.dosis.prescripcion.paciente = p and
      a.dosis.prescripcion.medicamento.principio = pa
    } |
    (sum a: admins | a.dosis.prescripcion.dosisCantidad) =< pa.maxDosisDiaria
}

assert PRO_004_UnicidadAdministracion {
  no disj a1, a2: Administracion | a1.dosis = a2.dosis
}

assert PRO_005_QRyAuditoriaObligatorios {
  all a: Administracion |
    a.qrEscaneado = a.dosis.prescripcion.paciente.qr and
    one a.auditoria and
    a.auditoria.dosisAuditada = a.dosis and
    a.auditoria.actor = a.administradoPor
}

assert PRO_006v2_EstadosBloqueadosYSeparacionFunciones {
  (no d: DosisProgramada |
    d.estadoDosis = Administrada and
    d.prescripcion.estado in Borrador + Rechazada + Cancelada)
  and
  (no pr: Prescripcion | some pr.validadoPor and pr.validadoPor = pr.prescritoPor)
}

assert PRO_007_EmergenciaConMotivoKitYAlerta {
  all a: Administracion |
    a.esEmergencia = True implies (
      a.dosis.prescripcion.estado = Prescrita and
      a.dosis.prescripcion.medicamento.enKitEmergencia = True and
      some a.motivoEmergencia and
      one a.alertaRetrospectiva and
      a.alertaRetrospectiva.notificaFarmacia = True and
      a.auditoria.esEmergencia = True
    )
}

assert PRO_008_MfaObligatorioEnCriticas {
  all a: Administracion |
    a.mfaVerificado = True and a.auditoria.mfaVerificado = True
}

-- No se puede administrar sin MFA (debe ser UNSAT)
pred exp5_adminSinMfaImposible {
  some a: Administracion | a.mfaVerificado = False
}

-- Coexistencia no vacua: flujo estándar + emergencia + alergia, ambos con MFA verificado (debe ser SAT)
pred exp6_coexistenciaConMfa {
  some aStd: Administracion | aStd.esEmergencia = False and aStd.mfaVerificado = True
  some aEm: Administracion | aEm.esEmergencia = True and aEm.mfaVerificado = True
  some p: Paciente | some p.alergias
}

check PRO_001v2_DisyuncionControlada for 6 but 6 Int
check PRO_002_NoAdminConAlergia for 6 but 6 Int
check PRO_003_NoExcedeDosisMaxima for 6 but 6 Int
check PRO_004_UnicidadAdministracion for 6 but 6 Int
check PRO_005_QRyAuditoriaObligatorios for 6 but 6 Int
check PRO_006v2_EstadosBloqueadosYSeparacionFunciones for 6 but 6 Int
check PRO_007_EmergenciaConMotivoKitYAlerta for 6 but 6 Int
check PRO_008_MfaObligatorioEnCriticas for 6 but 6 Int
run exp5_adminSinMfaImposible for 5 but 6 Int
run exp6_coexistenciaConMfa for 5 but 6 Int
