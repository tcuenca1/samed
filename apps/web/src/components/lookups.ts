import { api } from '../lib/api';
import { useLoad } from './ui';

/** Carga pacientes, medicamentos y prescripciones para mostrar nombres en vez de identificadores. */
export function useLookups(withPrescriptions = false) {
  const patients = useLoad(() => api.listPatients(), []);
  const meds = useLoad(() => api.listMedications(), []);
  const rx = useLoad(() => (withPrescriptions ? api.listPrescriptions() : Promise.resolve([])), [withPrescriptions]);
  const short = (id: string) => id.slice(0, 8);
  return {
    patients: patients.data ?? [],
    meds: meds.data ?? [],
    prescriptions: rx.data ?? [],
    loading: patients.loading || meds.loading || rx.loading,
    error: patients.error ?? meds.error ?? rx.error,
    patientName: (id: string) => patients.data?.find((p) => p.id === id)?.fullName ?? short(id),
    medName: (id: string) => meds.data?.find((m) => m.id === id)?.name ?? short(id),
    prescription: (id: string) => rx.data?.find((p) => p.id === id),
  };
}
