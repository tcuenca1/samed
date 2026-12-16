/*
 * Modelo formal Alloy 6 — Módulo crítico PN-05 v2 (con INC-001 / RF-034)
 * Proyecto: SAMed (Sistema de Administración Segura de Medicamentos)
 * ID: CI-501 (v2) · Fecha: 2026-12-15 · Responsable: Neyls
 * Alineado 1:1 con Especificacion_Formal_v2.md (INV-001v2, INV-002..006, INV-007)
 * e Informe_INC-001_v1.md §4 (experimentos 1..4).
 */
module samed_admin_dosis_v2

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
  esEmergencia: one Bool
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
  alertaRetrospectiva: lone AlertaFarmacia
}

-- Dominio base v2 (permite DosisProgramada en Prescrita solo para flujo de emergencia RF-034)
fact DominioBaseV2 {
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

  -- Dosis pueden existir en Validada/Completada/Suspendida o en Prescrita (solo emergencia)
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
      -- Rama estándar (STD): prescripción Validada/Completada, sin override
      (
        a.esEmergencia = False and
        a.dosis.prescripcion.estado in Validada + Completada and
        no a.motivoEmergencia and
        no a.alertaRetrospectiva
      )
      or
      -- Rama emergencia acotada (EMER, RF-034): prescripción Prescrita + kit + motivo + alerta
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

-- INV-003 (RN-003): Innegociable incluso en emergencia (incluye administraciones de emergencia en suma 24h)
fact INV_003_DosisMaximaDiaria {
  all p: Paciente, pa: PrincipioActivo |
    let admins = { a: Administracion |
      a.dosis.prescripcion.paciente = p and
      a.dosis.prescripcion.medicamento.principio = pa
    } |
    (sum a: admins | a.dosis.prescripcion.dosisCantidad) =< pa.maxDosisDiaria
}

-- INV-004 (RN-004): Unicidad estricta (UNIQUE scheduled_dose_id)
fact INV_004_NoDobleAdministracion {
  all d: DosisProgramada {
    lone a: Administracion | a.dosis = d
    d.estadoDosis = Administrada iff (some a: Administracion | a.dosis = d)
  }
}

-- INV-005 (RN-005): QR exacto del paciente innegociable incluso en emergencia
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

-- ============================================================================
-- EXPERIMENTOS DE VERIFICACIÓN FORMAL (INC-001 / EVI-MOD-002)
-- ============================================================================

-- Experimento 1: Contradicción directa entre INV-001 original y RF-034 crudo (debe ser UNSAT)
pred exp1_contradiccionDirectaV1 {
  -- INV-001 original exige toda Administracion sobre Validada+Completada
  (all a: Administracion | a.dosis.prescripcion.estado in Validada + Completada)
  and
  -- RF-034 crudo exige al menos una Administracion sobre Prescrita
  (some a0: Administracion | a0.dosis.prescripcion.estado = Prescrita)
}

-- Experimento 2: Contraejemplo de PRO-001 original cuando existe emergencia (debe hallar CONTRAEJEMPLO / SAT)
assert exp2_PRO_001_Original_ChocaConEmergencia {
  all a: Administracion |
    a.dosis.prescripcion.estado in Validada + Completada and
    a.administradoPor.rol = Enfermeria
}

-- Experimento 3: Propiedades v2 tras reformulación (todas deben ser UNSAT / 0 contraejemplos)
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

-- Experimento 4: No vacuidad (escenario estándar + escenario emergencia coexisten en el mismo modelo -> SAT)
pred exp4_escenarioEmergenciaCoexiste {
  some aStd: Administracion | aStd.esEmergencia = False and aStd.dosis.prescripcion.estado = Validada
  some aEm: Administracion | aEm.esEmergencia = True and aEm.dosis.prescripcion.estado = Prescrita
  some p: Paciente | some p.alergias
}

run exp1_contradiccionDirectaV1 for 5 but 6 Int
check exp2_PRO_001_Original_ChocaConEmergencia for 6 but 6 Int
check PRO_001v2_DisyuncionControlada for 6 but 6 Int
check PRO_002_NoAdminConAlergia for 6 but 6 Int
check PRO_003_NoExcedeDosisMaxima for 6 but 6 Int
check PRO_004_UnicidadAdministracion for 6 but 6 Int
check PRO_005_QRyAuditoriaObligatorios for 6 but 6 Int
check PRO_006v2_EstadosBloqueadosYSeparacionFunciones for 6 but 6 Int
check PRO_007_EmergenciaConMotivoKitYAlerta for 6 but 6 Int
run exp4_escenarioEmergenciaCoexiste for 5 but 6 Int
