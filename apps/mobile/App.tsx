import React, { useEffect, useRef, useState } from 'react';
import {
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { StatusBar } from 'expo-status-bar';
import {
  administerDoseApi,
  AlertItem,
  API_BASE_URL,
  ApiError,
  fetchAlerts,
  fetchPendingDoses,
  loginApi,
  logoutApi,
  MobileUser,
  PendingDoseItem,
  verifyMfaApi,
} from './src/services/api';
import {
  INACTIVITY_TIMEOUT_MS,
  InactivityGuard,
} from './src/features/auth/inactivity-guard';
import { MfaStepUpGuard } from './src/features/auth/mfa-guard';
import { OfflineGuard } from './src/features/doses/offline-guard';

export default function App(): React.JSX.Element {
  const [user, setUser] = useState<MobileUser | null>(null);
  const [username, setUsername] = useState<string>('enfermeria.samed');
  const [password, setPassword] = useState<string>('');
  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [doses, setDoses] = useState<PendingDoseItem[]>([]);
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [selectedDose, setSelectedDose] = useState<PendingDoseItem | null>(null);
  const [scannedQr, setScannedQr] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [scannerOpen, setScannerOpen] = useState<boolean>(false);
  const [mfaPromptOpen, setMfaPromptOpen] = useState<boolean>(false);
  const [mfaCode, setMfaCode] = useState<string>('');
  const [statusMessage, setStatusMessage] = useState<string>(
    'Inicie sesion con credenciales de Enfermeria para operar PN-05 y PN-06.',
  );

  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const offlineGuardRef = useRef<OfflineGuard>(new OfflineGuard());
  const inactivityRef = useRef<InactivityGuard>(new InactivityGuard(INACTIVITY_TIMEOUT_MS));
  const mfaGuardRef = useRef<MfaStepUpGuard>(new MfaStepUpGuard());

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      const connected = Boolean(state.isConnected && state.isInternetReachable !== false);
      offlineGuardRef.current.setConnectivity(connected);
      setIsOnline(connected);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) return;
    const interval = setInterval(() => {
      if (inactivityRef.current.isExpired()) {
        void handleLogout('Sesion cerrada automaticamente tras 5 min de inactividad (RF-031).');
      }
    }, 15000);
    return () => clearInterval(interval);
  }, [user]);

  const touchActivity = (): void => {
    inactivityRef.current.recordActivity();
  };

  const syncData = async (): Promise<void> => {
    touchActivity();
    if (!offlineGuardRef.current.getIsOnline()) {
      setStatusMessage('Sin conexion: mostrando ultima cache en modo solo lectura (RNF-015).');
      return;
    }
    try {
      const [pending, activeAlerts] = await Promise.all([
        fetchPendingDoses(),
        fetchAlerts(),
      ]);
      const nowIso = new Date().toISOString();
      offlineGuardRef.current.updateSnapshot(pending, activeAlerts, nowIso);
      setDoses(pending);
      setAlerts(activeAlerts);
      setLastSyncedAt(nowIso);
      setStatusMessage(`Sincronizado (${pending.length} dosis pendientes, ${activeAlerts.length} alertas).`);
    } catch (err) {
      if (err instanceof ApiError && err.statusCode === 401) {
        await handleLogout('Sesion expirada o revocada en servidor (401).');
        return;
      }
      setStatusMessage(err instanceof Error ? err.message : 'Error al sincronizar datos.');
    }
  };

  const handleLogin = async (): Promise<void> => {
    touchActivity();
    if (!isOnline) {
      setStatusMessage('Sin conexion: no es posible iniciar sesion.');
      return;
    }
    try {
      const res = await loginApi(username, password);
      setUser(res.user);
      setPassword('');
      setStatusMessage(`Sesion iniciada como ${res.user.fullName} (${res.user.role}).`);
      await syncData();
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Error al autenticar.');
    }
  };

  const handleLogout = async (reason?: string): Promise<void> => {
    await logoutApi().catch(() => undefined);
    mfaGuardRef.current.clear();
    setUser(null);
    setSelectedDose(null);
    setScannedQr('');
    setScannerOpen(false);
    setMfaPromptOpen(false);
    setMfaCode('');
    setStatusMessage(reason ?? 'Sesion cerrada correctamente.');
  };

  const handleConfirmAdministration = async (): Promise<void> => {
    touchActivity();
    if (!selectedDose) return;

    const gate = offlineGuardRef.current.canConfirmAdministration();
    if (!gate.allowed) {
      setStatusMessage(gate.reason ?? 'Confirmacion bloqueada.');
      return;
    }

    try {
      await administerDoseApi(selectedDose.id, scannedQr, notes);
      setStatusMessage(`Dosis ${selectedDose.id.slice(0, 8)} administrada y auditada correctamente.`);
      setSelectedDose(null);
      setScannedQr('');
      setNotes('');
      setMfaPromptOpen(false);
      await syncData();
    } catch (err) {
      if (err instanceof ApiError && MfaStepUpGuard.isMfaRequiredError(err.statusCode, err.code)) {
        setMfaPromptOpen(true);
        setStatusMessage('Verificacion MFA requerida (RFC-001): ingrese TOTP (6 digitos) o codigo de respaldo.');
        return;
      }
      setStatusMessage(err instanceof Error ? err.message : 'Error al confirmar administracion.');
    }
  };

  const handleVerifyMfa = async (): Promise<void> => {
    touchActivity();
    if (!MfaStepUpGuard.isMfaCodeFormatValid(mfaCode)) {
      setStatusMessage('Ingrese un codigo TOTP de 6 digitos o respaldo (XXXX-XXXX).');
      return;
    }
    try {
      const res = await verifyMfaApi(mfaCode);
      mfaGuardRef.current.recordStepUp(res.mfaVerifiedUntil);
      setMfaCode('');
      setMfaPromptOpen(false);
      setStatusMessage('Step-up MFA verificado (vigente 15 min). Reintentando administracion...');
      if (selectedDose) {
        await handleConfirmAdministration();
      }
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Codigo MFA invalido.');
    }
  };

  const openQrScanner = async (): Promise<void> => {
    touchActivity();
    if (!cameraPermission?.granted) {
      const perm = await requestCameraPermission();
      if (!perm.granted) {
        setStatusMessage('Permiso de camara denegado. Puede ingresar el codigo QR manualmente para pruebas.');
        return;
      }
    }
    setScannerOpen(true);
  };

  const gateStatus = offlineGuardRef.current.canConfirmAdministration();

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={styles.content} onTouchStart={touchActivity}>
        <View style={styles.header}>
          <Text style={styles.badge}>CI-603 · Android 11+ (API 30)</Text>
          <Text style={styles.title}>SAMed Enfermeria</Text>
          <Text style={styles.subtitle}>PN-05 Administracion segura · PN-06 Alertas</Text>
        </View>

        <View style={[styles.banner, isOnline ? styles.bannerOnline : styles.bannerOffline]}>
          <Text style={styles.bannerTitle}>
            {isOnline ? 'En linea' : 'Sin conexion — Solo lectura (RNF-015)'}
          </Text>
          <Text style={styles.bannerText}>
            {lastSyncedAt
              ? `Ultima sincronizacion: ${lastSyncedAt}`
              : 'Sin sincronizacion previa.'}
          </Text>
        </View>

        {!user ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Inicio de sesion (RF-001)</Text>
            <TextInput
              style={styles.input}
              value={username}
              onChangeText={setUsername}
              autoCapitalize="none"
              placeholder="Usuario (ej. enfermeria.samed)"
            />
            <TextInput
              style={styles.input}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              placeholder="Contrasena"
            />
            <Pressable
              style={[styles.button, !isOnline && styles.buttonDisabled]}
              disabled={!isOnline}
              onPress={() => void handleLogin()}
            >
              <Text style={styles.buttonText}>Ingresar</Text>
            </Pressable>
          </View>
        ) : (
          <>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>
                Sesion: {user.fullName} ({user.role})
              </Text>
              <View style={styles.row}>
                <Pressable style={styles.button} onPress={() => void syncData()}>
                  <Text style={styles.buttonText}>Sincronizar</Text>
                </Pressable>
                <Pressable style={styles.buttonSecondary} onPress={() => void handleLogout()}>
                  <Text style={styles.buttonText}>Cerrar sesion</Text>
                </Pressable>
              </View>
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>PN-06 · Alertas activas ({alerts.length})</Text>
              {alerts.length === 0 ? (
                <Text style={styles.cardText}>Sin alertas activas en este momento.</Text>
              ) : (
                alerts.map((a) => (
                  <Text key={a.id} style={styles.alertRow}>
                    [{a.type}] Dosis {a.scheduledDoseId.slice(0, 8)}
                    {a.notifyPharmacy ? ' · Notificar Farmacia' : ''}
                  </Text>
                ))
              )}
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>PN-06 · Dosis pendientes ({doses.length})</Text>
              {doses.map((dose) => (
                <Pressable
                  key={dose.id}
                  style={[
                    styles.doseItem,
                    selectedDose?.id === dose.id && styles.doseItemSelected,
                  ]}
                  onPress={() => {
                    touchActivity();
                    setSelectedDose(dose);
                  }}
                >
                  <Text style={styles.doseTitle}>
                    {dose.patientName ?? dose.patientId} · {dose.medicationName ?? 'Medicamento'} ({dose.doseMg} mg)
                  </Text>
                  <Text style={styles.cardText}>
                    Estado: {dose.status} · Programada: {dose.scheduledAt}
                  </Text>
                </Pressable>
              ))}
            </View>

            {selectedDose && (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>PN-05 · Confirmar administracion (QR)</Text>
                <Text style={styles.cardText}>
                  Dosis seleccionada: {selectedDose.id.slice(0, 8)} ({selectedDose.doseMg} mg)
                </Text>

                {scannerOpen ? (
                  <View style={styles.cameraBox}>
                    <CameraView
                      style={styles.camera}
                      barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                      onBarcodeScanned={({ data }) => {
                        setScannedQr(data);
                        setScannerOpen(false);
                        setStatusMessage(`QR capturado: ${data}`);
                      }}
                    />
                  </View>
                ) : (
                  <Pressable style={styles.buttonSecondary} onPress={() => void openQrScanner()}>
                    <Text style={styles.buttonText}>Escanear pulsera QR con camara</Text>
                  </Pressable>
                )}

                <TextInput
                  style={styles.input}
                  value={scannedQr}
                  onChangeText={setScannedQr}
                  placeholder="Codigo QR (o ingreso manual para emulador)"
                />
                <TextInput
                  style={styles.input}
                  value={notes}
                  onChangeText={setNotes}
                  placeholder="Observaciones clinicas opcionales"
                />

                <Pressable
                  style={[styles.button, !gateStatus.allowed && styles.buttonDisabled]}
                  disabled={!gateStatus.allowed}
                  onPress={() => void handleConfirmAdministration()}
                >
                  <Text style={styles.buttonText}>
                    {gateStatus.allowed
                      ? 'Confirmar administracion (PN-05)'
                      : 'Confirmacion bloqueada sin conexion'}
                  </Text>
                </Pressable>

                {mfaPromptOpen && (
                  <View style={styles.card}>
                    <Text style={styles.cardTitle}>Verificacion MFA requerida (RFC-001)</Text>
                    <Text style={styles.cardText}>
                      Ingrese TOTP de 6 digitos o codigo de respaldo (XXXX-XXXX). Su sesion actual no se cierra.
                    </Text>
                    <TextInput
                      style={styles.input}
                      value={mfaCode}
                      onChangeText={setMfaCode}
                      autoCapitalize="characters"
                      placeholder="123456 o ABCD-1234"
                    />
                    <Pressable style={styles.button} onPress={() => void handleVerifyMfa()}>
                      <Text style={styles.buttonText}>Verificar MFA y continuar</Text>
                    </Pressable>
                  </View>
                )}
              </View>
            )}
          </>
        )}

        <View style={styles.footer}>
          <Text style={styles.footerLabel}>API: {API_BASE_URL}</Text>
          <Text style={styles.statusNote}>{statusMessage}</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F4F7FA' },
  content: { padding: 18, gap: 14 },
  header: { gap: 4 },
  badge: {
    alignSelf: 'flex-start',
    backgroundColor: '#DBEAFE',
    color: '#1E3A8A',
    fontSize: 12,
    fontWeight: '600',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  title: { fontSize: 24, fontWeight: '700', color: '#0F172A' },
  subtitle: { fontSize: 13, color: '#475569' },
  banner: { padding: 12, borderRadius: 10, borderWidth: 1, gap: 4 },
  bannerOnline: { backgroundColor: '#ECFDF5', borderColor: '#A7F3D0' },
  bannerOffline: { backgroundColor: '#FEF2F2', borderColor: '#FECACA' },
  bannerTitle: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  bannerText: { fontSize: 12, color: '#334155' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 10,
  },
  cardTitle: { fontSize: 15, fontWeight: '700', color: '#0F172A' },
  cardText: { fontSize: 13, color: '#475569' },
  input: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    backgroundColor: '#F8FAFC',
  },
  row: { flexDirection: 'row', gap: 10 },
  button: {
    backgroundColor: '#0F766E',
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: 8,
    alignItems: 'center',
  },
  buttonSecondary: {
    backgroundColor: '#334155',
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: 8,
    alignItems: 'center',
  },
  buttonDisabled: { backgroundColor: '#94A3B8' },
  buttonText: { color: '#FFFFFF', fontSize: 13, fontWeight: '600' },
  alertRow: { fontSize: 13, color: '#991B1B', fontWeight: '600' },
  doseItem: {
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 3,
  },
  doseItemSelected: { borderColor: '#0F766E', backgroundColor: '#F0FDFA' },
  doseTitle: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  cameraBox: { height: 220, overflow: 'hidden', borderRadius: 10 },
  camera: { flex: 1 },
  footer: { padding: 12, borderRadius: 10, backgroundColor: '#E2E8F0', gap: 4 },
  footerLabel: { fontSize: 12, fontWeight: '700', color: '#334155' },
  statusNote: { fontSize: 12, color: '#0F172A' },
});
