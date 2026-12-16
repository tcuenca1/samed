import { Module } from '@nestjs/common';
import { PrismaModule } from './prisma/prisma.module';
import { AuditModule } from './audit/audit.module';
import { AuthModule } from './auth/auth.module';
import { HealthModule } from './health/health.module';
import { UsersModule } from './users/users.module';
import { PatientsModule } from './patients/patients.module';
import { MedicationsModule } from './medications/medications.module';
import { PrescriptionsModule } from './prescriptions/prescriptions.module';
import { PharmacyModule } from './pharmacy/pharmacy.module';
import { AdministrationsModule } from './administrations/administrations.module';
import { AlertsModule } from './alerts/alerts.module';
import { ReportsModule } from './reports/reports.module';

@Module({
  imports: [
    PrismaModule,
    AuditModule,
    AuthModule,
    HealthModule,
    UsersModule,
    PatientsModule,
    MedicationsModule,
    PrescriptionsModule,
    PharmacyModule,
    AdministrationsModule,
    AlertsModule,
    ReportsModule,
  ],
})
export class AppModule {}
