# Procesos de negocio de SAMed

Versión: v1 · 2026-12-14 · Responsable: Juan · Estado: Propuesto
Requisitos y reglas: ver `Requisitos_v1.md`.

## 0. Estados

Se separan los estados de la **prescripción** y de la **dosis**. Una prescripción genera varias dosis: si la prescripción pasara a "Administrada" tras la primera, las demás quedarían bloqueadas; y si pasara a "Dispensada", RN-001 (exige Validada) impediría administrar.

| Entidad | Estados |
|---|---|
| Prescripción | Borrador → Prescrita → Validada → Completada. Salidas: Rechazada, Cancelada (antes de validar), Suspendida (ya validada) |
| Dosis | Programada → Dispensada → Administrada. Salidas: Omitida, Cancelada |

## PN-01 · Admisión y alergias
**Actores:** Administrador (admisión), Médico (alergias). **Requisitos:** RF-006, RF-007, RF-023. **Reglas:** RN-002.
1. El Administrador busca al paciente para evitar duplicados.
2. Registra los datos de admisión (sintéticos).
3. El sistema asigna identificador y genera el QR de la pulsera.
4. El Médico registra alergias o marca "sin alergias conocidas".

**Excepciones:** paciente ya existente → se reutiliza; datos inválidos → no se guarda.

## PN-02 · Prescripción
**Actor:** Médico. **Requisitos:** RF-008, RF-016.
1. Selecciona al paciente y revisa sus alergias.
2. Crea la prescripción (Borrador) con medicamento, dosis, vía, frecuencia y duración.
3. La emite (Prescrita).

**Excepciones:** Borrador o Prescrita pueden cancelarse; una Validada puede suspenderse y sus dosis pendientes se cancelan. Para corregir una emitida se cancela y se crea otra.

## PN-03 · Validación farmacéutica
**Actor:** Farmacéutico (no puede ser quien prescribió). **Requisitos:** RF-009 a RF-011, RF-028, RF-029. **Reglas:** RN-002, RN-003.
1. Abre una prescripción Prescrita.
2. El sistema comprueba alergias y dosis máxima.
3. Consulta interacciones en el servicio externo.
4. El Farmacéutico valida (Validada) o rechaza con motivo (Rechazada).
5. Al validar se generan las dosis (Programada).

**Excepciones:** alergia o exceso → no se puede validar; servicio caído → revisión manual confirmada y auditada.

## PN-04 · Dispensación
**Actor:** Farmacéutico. **Requisitos:** RF-012, RF-013. **Reglas:** RN-001.
1. Consulta las dosis Programadas de prescripciones Validadas.
2. Elige un lote vigente (primero el que caduca antes, propuesto).
3. Confirma: la dosis pasa a Dispensada y baja el stock, en una sola transacción.

**Excepciones:** sin stock o lote caducado → se rechaza y la dosis sigue Programada.

## PN-05 · Administración de dosis (proceso crítico)
**Actor:** Enfermería (web y Android). **Requisitos:** RF-014, RF-015. **Reglas:** RN-001 a RN-006.
1. Consulta las dosis pendientes.
2. Selecciona una dosis Dispensada.
3. Escanea el QR del paciente (RN-005).
4. El servidor verifica estado de la prescripción (RN-001), alergia (RN-002), dosis máxima (RN-003) y que no esté administrada (RN-004).
5. La enfermera administra y confirma.
6. El servidor vuelve a verificar y guarda administración y auditoría en una sola transacción (RN-006).
7. Si era la última dosis, la prescripción pasa a Completada.

**Excepciones:** una verificación falla → bloqueo y auditoría; no se administra por otra causa → Omitida con motivo; sin conexión → no se registra (RNF-015, propuesto).

**Riesgo abierto:** el medicamento se administra físicamente antes de confirmar (paso 5). Si la confirmación falla, el registro no refleja la realidad. Debe analizarse en seguridad y confiabilidad.

### Estados de la dosis
```mermaid
stateDiagram-v2
    [*] --> Programada: prescripción Validada (PN-03)
    Programada --> Dispensada: lote vigente con stock (PN-04)
    Dispensada --> Administrada: RN-001 a RN-006 cumplidas
    Programada --> Omitida: motivo registrado
    Dispensada --> Omitida: motivo registrado
    Programada --> Cancelada: prescripción suspendida
    Dispensada --> Cancelada: prescripción suspendida
    Administrada --> [*]
    Omitida --> [*]
    Cancelada --> [*]
```

### Estados de la prescripción
```mermaid
stateDiagram-v2
    [*] --> Borrador
    Borrador --> Prescrita: médico emite
    Borrador --> Cancelada
    Prescrita --> Cancelada
    Prescrita --> Validada: farmacéutico valida
    Prescrita --> Rechazada: farmacéutico rechaza
    Validada --> Suspendida: médico suspende
    Validada --> Completada: sin dosis pendientes
    Rechazada --> [*]
    Cancelada --> [*]
    Suspendida --> [*]
    Completada --> [*]
```

## PN-06 · Alertas de dosis
**Actores:** Sistema, Enfermería. **Requisitos:** RF-024 a RF-027.
1. El sistema revisa las dosis Programadas y Dispensadas.
2. Avisa las próximas (15 min antes, propuesto).
3. Marca y alerta las atrasadas (más de 30 min, propuesto). "Atrasada" es una marca, no un estado.
4. Enfermería abre la alerta y pasa a PN-05, o registra la omisión.

**Excepciones:** dosis atrasada sin Dispensar → se avisa también a Farmacia; una alerta no cambia estados por sí sola.
