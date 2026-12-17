import { PrismaClient, Role, PrescriptionStatus, DoseStatus } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import {
  deriveSeedBackupCodes,
  deriveSeedMfaSecret,
  hashBackupCode,
} from '../src/auth/totp.util';

const prisma = new PrismaClient();

async function main(): Promise<void> {
  // Contraseña sintética común solo para entorno local/pruebas (datos 100 % sintéticos).
  const defaultPassword = process.env.SEED_DEFAULT_PASSWORD ?? 'Samed2026!';
  const passwordHash = await bcrypt.hash(defaultPassword, 10);

  const usersData = [
    { username: 'admin.samed', fullName: 'Admin Sintetico SAMed', role: Role.ADMINISTRADOR },
    { username: 'medico.samed', fullName: 'Dra. Elena Sintetica', role: Role.MEDICO },
    { username: 'farmacia.samed', fullName: 'QF. Carlos Sintetico', role: Role.FARMACEUTICO },
    { username: 'enfermeria.samed', fullName: 'Lic. Ana Sintetica', role: Role.ENFERMERIA },
    { username: 'auditor.samed', fullName: 'Aud. Luis Sintetico', role: Role.AUDITOR },
  ];

  const users: Record<string, { id: string }> = {};
  for (const u of usersData) {
    const mfaSecret = deriveSeedMfaSecret(u.username);
    const mfaBackupCodesHash = deriveSeedBackupCodes(u.username).map(hashBackupCode);
    const rec = await prisma.user.upsert({
      where: { username: u.username },
      update: {
        fullName: u.fullName,
        role: u.role,
        isActive: true,
        mfaEnabled: true,
        mfaSecret,
        mfaBackupCodesHash,
        mfaFailedAttempts: 0,
        mfaLockedUntil: null,
      },
      create: {
        username: u.username,
        fullName: u.fullName,
        role: u.role,
        passwordHash,
        isActive: true,
        mfaEnabled: true,
        mfaSecret,
        mfaBackupCodesHash,
      },
    });
    users[u.username] = rec;
  }

  const medsData = [
    { code: 'MED-PAR-500', name: 'Paracetamol 500 mg', activeIngredient: 'paracetamol', maxDailyDoseMg: 4000, unit: 'mg' },
    { code: 'MED-AMO-500', name: 'Amoxicilina 500 mg', activeIngredient: 'amoxicilina', maxDailyDoseMg: 3000, unit: 'mg' },
    { code: 'MED-IBU-400', name: 'Ibuprofeno 400 mg', activeIngredient: 'ibuprofeno', maxDailyDoseMg: 2400, unit: 'mg' },
    { code: 'MED-WAR-005', name: 'Warfarina 5 mg', activeIngredient: 'warfarina', maxDailyDoseMg: 10, unit: 'mg' },
  ];

  const meds: Record<string, { id: string }> = {};
  for (const m of medsData) {
    const rec = await prisma.medication.upsert({
      where: { code: m.code },
      update: { name: m.name, activeIngredient: m.activeIngredient, maxDailyDoseMg: m.maxDailyDoseMg, unit: m.unit },
      create: m,
    });
    meds[m.code] = rec;
  }

  const patientsData = [
    {
      documentNumber: 'SYN-0001',
      qrCode: 'SAMED-PAT-0001',
      fullName: 'Paciente Sintetico Uno',
      birthDate: new Date('1985-04-12'),
      ward: 'Medicina Interna',
      bed: 'C-101',
      noKnownAllergies: false,
    },
    {
      documentNumber: 'SYN-0002',
      qrCode: 'SAMED-PAT-0002',
      fullName: 'Paciente Sintetico Dos',
      birthDate: new Date('1990-08-20'),
      ward: 'Medicina Interna',
      bed: 'C-102',
      noKnownAllergies: true,
    },
    {
      documentNumber: 'SYN-0003',
      qrCode: 'SAMED-PAT-0003',
      fullName: 'Paciente Sintetico Tres',
      birthDate: new Date('1978-11-05'),
      ward: 'Observacion',
      bed: 'O-201',
      noKnownAllergies: true,
    },
  ];

  const patients: Record<string, { id: string }> = {};
  for (const p of patientsData) {
    const rec = await prisma.patient.upsert({
      where: { documentNumber: p.documentNumber },
      update: { fullName: p.fullName, ward: p.ward, bed: p.bed },
      create: { ...p, admittedById: users['admin.samed'].id },
    });
    patients[p.documentNumber] = rec;
  }

  await prisma.allergy.upsert({
    where: {
      patientId_activeIngredient: {
        patientId: patients['SYN-0001'].id,
        activeIngredient: 'amoxicilina',
      },
    },
    update: {},
    create: {
      patientId: patients['SYN-0001'].id,
      activeIngredient: 'amoxicilina',
      severity: 'GRAVE',
      notes: 'Alergia sintetica de prueba para RN-002',
      recordedById: users['medico.samed'].id,
    },
  });

  const nextYear = new Date();
  nextYear.setFullYear(nextYear.getFullYear() + 1);
  const lastYear = new Date();
  lastYear.setFullYear(lastYear.getFullYear() - 1);

  const batchPar = await prisma.medicationBatch.upsert({
    where: {
      medicationId_lotNumber: {
        medicationId: meds['MED-PAR-500'].id,
        lotNumber: 'LOT-PAR-2027A',
      },
    },
    update: {},
    create: {
      medicationId: meds['MED-PAR-500'].id,
      lotNumber: 'LOT-PAR-2027A',
      quantityInitial: 200,
      quantityAvailable: 198,
      expirationDate: nextYear,
      registeredById: users['farmacia.samed'].id,
    },
  });

  await prisma.medicationBatch.upsert({
    where: {
      medicationId_lotNumber: {
        medicationId: meds['MED-IBU-400'].id,
        lotNumber: 'LOT-IBU-CADUCADO',
      },
    },
    update: {},
    create: {
      medicationId: meds['MED-IBU-400'].id,
      lotNumber: 'LOT-IBU-CADUCADO',
      quantityInitial: 50,
      quantityAvailable: 50,
      expirationDate: lastYear,
      registeredById: users['farmacia.samed'].id,
    },
  });

  const existingRx = await prisma.prescription.findFirst({
    where: { patientId: patients['SYN-0002'].id, medicationId: meds['MED-PAR-500'].id },
  });

  if (!existingRx) {
    const now = new Date();
    const rx = await prisma.prescription.create({
      data: {
        patientId: patients['SYN-0002'].id,
        medicationId: meds['MED-PAR-500'].id,
        prescribedById: users['medico.samed'].id,
        validatedById: users['farmacia.samed'].id,
        status: PrescriptionStatus.VALIDADA,
        doseMg: 500,
        route: 'ORAL',
        frequencyHours: 8,
        durationDays: 1,
        interactionsChecked: true,
        emittedAt: now,
        validatedAt: now,
      },
    });

    await prisma.scheduledDose.createMany({
      data: [
        {
          prescriptionId: rx.id,
          patientId: patients['SYN-0002'].id,
          batchId: batchPar.id,
          dispensedById: users['farmacia.samed'].id,
          status: DoseStatus.DISPENSADA,
          doseMg: 500,
          scheduledAt: new Date(now.getTime() + 10 * 60 * 1000),
          dispensedAt: now,
        },
        {
          prescriptionId: rx.id,
          patientId: patients['SYN-0002'].id,
          status: DoseStatus.PROGRAMADA,
          doseMg: 500,
          scheduledAt: new Date(now.getTime() + 8 * 60 * 60 * 1000),
        },
      ],
    });
  }

  console.log('Seed sintetico SAMed completado correctamente.');
}

main()
  .catch((err) => {
    console.error('Error en seed SAMed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
