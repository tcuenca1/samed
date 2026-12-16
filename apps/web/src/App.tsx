import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth/AuthContext';
import { Protected, RequirePermiso } from './components/Guards';
import { Layout } from './components/Layout';
import { navFor } from './lib/nav';
import { AlertsPage } from './pages/AlertsPage';
import { AuditPage } from './pages/AuditPage';
import { BatchesPage } from './pages/BatchesPage';
import { CatalogPage } from './pages/CatalogPage';
import { DashboardPage } from './pages/DashboardPage';
import { DispensePage } from './pages/DispensePage';
import { DosesPage } from './pages/DosesPage';
import { HistoryPage } from './pages/HistoryPage';
import { LoginPage } from './pages/LoginPage';
import { PatientDetailPage } from './pages/PatientDetailPage';
import { PatientsPage } from './pages/PatientsPage';
import { PrescriptionsPage } from './pages/PrescriptionsPage';
import { UsersPage } from './pages/UsersPage';
import { ValidationPage } from './pages/ValidationPage';

function Home() {
  const { user } = useAuth();
  const first = user ? navFor(user.role)[0] : undefined;
  return first ? <Navigate to={first.to} replace /> : <p>Su rol no tiene secciones disponibles.</p>;
}

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<Protected />}>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="usuarios" element={<RequirePermiso permiso="users:read"><UsersPage /></RequirePermiso>} />
          <Route path="pacientes" element={<RequirePermiso permiso="patients:read"><PatientsPage /></RequirePermiso>} />
          <Route path="pacientes/:id" element={<RequirePermiso permiso="patients:clinical"><PatientDetailPage /></RequirePermiso>} />
          <Route path="prescripciones" element={<RequirePermiso permiso="prescriptions:write"><PrescriptionsPage /></RequirePermiso>} />
          <Route path="prescripciones/:id/historial" element={<RequirePermiso permiso="prescriptions:read"><HistoryPage /></RequirePermiso>} />
          <Route path="validacion" element={<RequirePermiso permiso="prescriptions:validate"><ValidationPage /></RequirePermiso>} />
          <Route path="catalogo" element={<RequirePermiso permiso="medications:write"><CatalogPage /></RequirePermiso>} />
          <Route path="lotes" element={<RequirePermiso permiso="pharmacy:batches"><BatchesPage /></RequirePermiso>} />
          <Route path="dispensacion" element={<RequirePermiso permiso="pharmacy:dispense"><DispensePage /></RequirePermiso>} />
          <Route path="dosis" element={<RequirePermiso permiso="doses:pending"><DosesPage /></RequirePermiso>} />
          <Route path="alertas" element={<RequirePermiso permiso="alerts:read" roles={['ENFERMERIA', 'FARMACEUTICO']}><AlertsPage /></RequirePermiso>} />
          <Route path="auditoria" element={<RequirePermiso permiso="audit:read"><AuditPage /></RequirePermiso>} />
          <Route path="tablero" element={<RequirePermiso permiso="reports:read"><DashboardPage /></RequirePermiso>} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
