import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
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
import { colors, radius, spacing } from './src/theme/tokens';

type TabKey = 'doses' | 'alerts' | 'profile';
type ToastTone = 'info' | 'success' | 'warning' | 'danger';

function formatShortTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('es-EC', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0];
  const last = parts[parts.length - 1];
  if (!first) return 'SM';
  if (parts.length === 1 || !last) return first.slice(0, 2).toUpperCase();
  return `${first.charAt(0)}${last.charAt(0)}`.toUpperCase();
}

export default function App(): React.JSX.Element {
  const [user, setUser] = useState<MobileUser | null>(null);
  const [activeTab, setActiveTab] = useState<TabKey>('doses');
  const [username, setUsername] = useState<string>('enfermeria.samed');
  const [password, setPassword] = useState<string>('');
  const [showPwd, setShowPwd] = useState<boolean>(false);
  const [busy, setBusy] = useState<boolean>(false);
  const [syncing, setSyncing] = useState<boolean>(false);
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
  const [toast, setToast] = useState<{ tone: ToastTone; text: string } | null>(null);

  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const offlineGuardRef = useRef<OfflineGuard>(new OfflineGuard());
  const inactivityRef = useRef<InactivityGuard>(new InactivityGuard(INACTIVITY_TIMEOUT_MS));
  const mfaGuardRef = useRef<MfaStepUpGuard>(new MfaStepUpGuard());

  const showToast = (tone: ToastTone, text: string): void => {
    setToast({ tone, text });
  };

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
        void handleLogout('Sesión cerrada automáticamente tras 5 min de inactividad.');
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
      showToast('warning', 'Sin conexión: mostrando última caché en modo solo lectura.');
      return;
    }
    setSyncing(true);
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
      showToast('success', `Sincronizado: ${pending.length} dosis pendientes y ${activeAlerts.length} alertas.`);
    } catch (err) {
      if (err instanceof ApiError && err.statusCode === 401) {
        await handleLogout('Sesión expirada o revocada en servidor.');
        return;
      }
      showToast('danger', err instanceof Error ? err.message : 'Error al sincronizar datos.');
    } finally {
      setSyncing(false);
    }
  };

  const handleLogin = async (): Promise<void> => {
    touchActivity();
    if (!isOnline) {
      showToast('warning', 'Sin conexión: no es posible iniciar sesión.');
      return;
    }
    setBusy(true);
    try {
      const res = await loginApi(username, password);
      setUser(res.user);
      setPassword('');
      setActiveTab('doses');
      showToast('success', `Bienvenido/a, ${res.user.fullName}.`);
      await syncData();
    } catch (err) {
      showToast('danger', err instanceof Error ? err.message : 'Credenciales inválidas.');
    } finally {
      setBusy(false);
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
    showToast('info', reason ?? 'Sesión cerrada correctamente.');
  };

  const handleConfirmAdministration = async (): Promise<void> => {
    touchActivity();
    if (!selectedDose) return;

    const gate = offlineGuardRef.current.canConfirmAdministration();
    if (!gate.allowed) {
      showToast('warning', gate.reason ?? 'Confirmación bloqueada sin conexión.');
      return;
    }

    setBusy(true);
    try {
      await administerDoseApi(selectedDose.id, scannedQr, notes);
      showToast('success', 'Dosis administrada y auditada correctamente.');
      setSelectedDose(null);
      setScannedQr('');
      setNotes('');
      setScannerOpen(false);
      setMfaPromptOpen(false);
      await syncData();
    } catch (err) {
      if (err instanceof ApiError && MfaStepUpGuard.isMfaRequiredError(err.statusCode, err.code)) {
        setMfaPromptOpen(true);
        showToast('warning', 'Confirme su código MFA (6 dígitos o respaldo) para continuar.');
        return;
      }
      showToast('danger', err instanceof Error ? err.message : 'Error al confirmar administración.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyMfa = async (): Promise<void> => {
    touchActivity();
    if (!MfaStepUpGuard.isMfaCodeFormatValid(mfaCode)) {
      showToast('danger', 'Ingrese un código TOTP de 6 dígitos o respaldo (XXXX-XXXX).');
      return;
    }
    setBusy(true);
    try {
      const res = await verifyMfaApi(mfaCode);
      mfaGuardRef.current.recordStepUp(res.mfaVerifiedUntil);
      setMfaCode('');
      setMfaPromptOpen(false);
      showToast('success', 'MFA verificado (vigente 15 min). Reintentando confirmación…');
      if (selectedDose) {
        await handleConfirmAdministration();
      }
    } catch (err) {
      showToast('danger', err instanceof Error ? err.message : 'Código MFA inválido.');
    } finally {
      setBusy(false);
    }
  };

  const openQrScanner = async (): Promise<void> => {
    touchActivity();
    if (!cameraPermission?.granted) {
      const perm = await requestCameraPermission();
      if (!perm.granted) {
        showToast('warning', 'Permiso de cámara denegado. Puede ingresar el código QR manualmente.');
        return;
      }
    }
    setScannerOpen(true);
  };

  const gateStatus = offlineGuardRef.current.canConfirmAdministration();

  const renderToast = () => {
    if (!toast) return null;
    const toneStyle =
      toast.tone === 'success'
        ? styles.toastSuccess
        : toast.tone === 'warning'
          ? styles.toastWarning
          : toast.tone === 'danger'
            ? styles.toastDanger
            : styles.toastInfo;
    const iconName =
      toast.tone === 'success'
        ? 'check-circle'
        : toast.tone === 'warning'
          ? 'alert-triangle'
          : toast.tone === 'danger'
            ? 'alert-circle'
            : 'info';
    const iconColor =
      toast.tone === 'success'
        ? colors.successText
        : toast.tone === 'warning'
          ? colors.warningText
          : toast.tone === 'danger'
            ? colors.dangerText
            : colors.infoText;

    return (
      <View style={[styles.toast, toneStyle]}>
        <Feather name={iconName} size={16} color={iconColor} />
        <Text style={[styles.toastText, { color: iconColor }]}>{toast.text}</Text>
        <Pressable onPress={() => setToast(null)} hitSlop={8}>
          <Feather name="x" size={15} color={iconColor} />
        </Pressable>
      </View>
    );
  };

  if (!user) {
    return (
      <SafeAreaView style={styles.loginContainer}>
        <StatusBar style="light" />
        <View style={styles.loginHero}>
          <View style={styles.brandIconBox}>
            <Feather name="shield" size={26} color={colors.textInverse} />
          </View>
          <Text style={styles.loginBrandTitle}>SAMed Enfermería</Text>
          <Text style={styles.loginBrandSub}>
            Administración segura de medicamentos con verificación QR en cama
          </Text>
          <View style={[styles.statusChip, isOnline ? styles.chipOnline : styles.chipOffline]}>
            <View
              style={[
                styles.statusDot,
                { backgroundColor: isOnline ? colors.accent500 : colors.dangerSolid },
              ]}
            />
            <Text style={styles.statusChipText}>
              {isOnline ? 'Conectado al servidor clínico' : 'Sin conexión a red'}
            </Text>
          </View>
        </View>

        <ScrollView contentContainerStyle={styles.loginBody} keyboardShouldPersistTaps="handled">
          {renderToast()}

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Iniciar sesión</Text>
            <Text style={styles.cardSubtitle}>
              Use sus credenciales institucionales de Enfermería.
            </Text>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Usuario</Text>
              <View style={styles.inputRow}>
                <Feather name="user" size={16} color={colors.textMuted} />
                <TextInput
                  style={styles.inputInner}
                  value={username}
                  onChangeText={setUsername}
                  autoCapitalize="none"
                  placeholder="ej. enfermeria.samed"
                  placeholderTextColor={colors.textMuted}
                />
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Contraseña</Text>
              <View style={styles.inputRow}>
                <Feather name="lock" size={16} color={colors.textMuted} />
                <TextInput
                  style={styles.inputInner}
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPwd}
                  placeholder="Ingrese su contraseña"
                  placeholderTextColor={colors.textMuted}
                />
                <Pressable onPress={() => setShowPwd((v) => !v)} hitSlop={8}>
                  <Feather name={showPwd ? 'eye-off' : 'eye'} size={16} color={colors.textMuted} />
                </Pressable>
              </View>
            </View>

            <Pressable
              style={({ pressed }) => [
                styles.primaryBtn,
                (!isOnline || busy) && styles.btnDisabled,
                pressed && styles.btnPressed,
              ]}
              disabled={!isOnline || busy}
              onPress={() => void handleLogin()}
            >
              {busy ? (
                <ActivityIndicator color={colors.textInverse} size="small" />
              ) : (
                <>
                  <Feather name="log-in" size={16} color={colors.textInverse} />
                  <Text style={styles.primaryBtnText}>Ingresar</Text>
                </>
              )}
            </Pressable>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.appContainer}>
      <StatusBar style="light" />

      {/* Encabezado clínico compacto */}
      <View style={styles.appHeader}>
        <View style={styles.headerLeft}>
          <View style={styles.headerBrandBadge}>
            <Feather name="shield" size={17} color={colors.textInverse} />
          </View>
          <View>
            <Text style={styles.headerTitle}>SAMed</Text>
            <Text style={styles.headerSub}>{user.fullName}</Text>
          </View>
        </View>

        <View style={styles.headerRight}>
          <View style={[styles.netPill, isOnline ? styles.netPillOnline : styles.netPillOffline]}>
            <View
              style={[
                styles.statusDot,
                { backgroundColor: isOnline ? colors.accent500 : colors.dangerSolid },
              ]}
            />
            <Text style={styles.netPillText}>{isOnline ? 'En línea' : 'Solo lectura'}</Text>
          </View>
          <Pressable
            style={({ pressed }) => [styles.iconBtn, pressed && styles.btnPressed]}
            onPress={() => void syncData()}
            accessibilityLabel="Sincronizar datos"
          >
            {syncing ? (
              <ActivityIndicator size="small" color={colors.textInverse} />
            ) : (
              <Feather name="refresh-cw" size={17} color={colors.textInverse} />
            )}
          </Pressable>
        </View>
      </View>

      {/* Cuerpo por pestaña */}
      <ScrollView
        style={styles.flex1}
        contentContainerStyle={styles.screenContent}
        onTouchStart={touchActivity}
      >
        {renderToast()}

        {activeTab === 'doses' && (
          <View style={styles.sectionStack}>
            <View style={styles.sectionRow}>
              <View>
                <Text style={styles.sectionTitle}>Dosis pendientes</Text>
                <Text style={styles.sectionSub}>
                  Toque una dosis para escanear la pulsera QR y confirmar.
                </Text>
              </View>
              <View style={styles.countPill}>
                <Text style={styles.countPillText}>{doses.length}</Text>
              </View>
            </View>

            {doses.length === 0 ? (
              <View style={styles.emptyCard}>
                <Feather name="check-circle" size={28} color={colors.accent600} />
                <Text style={styles.emptyTitle}>Sin dosis pendientes</Text>
                <Text style={styles.emptySub}>
                  Todas las dosis programadas están al día. Pulse sincronizar para actualizar.
                </Text>
              </View>
            ) : (
              doses.map((dose) => {
                const dispensed = dose.status === 'DISPENSADA';
                return (
                  <Pressable
                    key={dose.id}
                    style={({ pressed }) => [
                      styles.doseCard,
                      pressed && styles.cardPressed,
                    ]}
                    onPress={() => {
                      touchActivity();
                      setSelectedDose(dose);
                      setScannedQr('');
                      setNotes('');
                      setScannerOpen(false);
                    }}
                  >
                    <View style={styles.doseCardTop}>
                      <Text style={styles.dosePatient}>
                        {dose.patientName ?? dose.patientId}
                      </Text>
                      <View
                        style={[
                          styles.statusBadge,
                          dispensed ? styles.badgeSuccess : styles.badgeInfo,
                        ]}
                      >
                        <Text
                          style={[
                            styles.statusBadgeText,
                            dispensed ? styles.badgeTextSuccess : styles.badgeTextInfo,
                          ]}
                        >
                          {dose.status}
                        </Text>
                      </View>
                    </View>

                    <Text style={styles.doseMed}>
                      {dose.medicationName ?? 'Medicamento'} · {dose.doseMg} mg
                    </Text>

                    <View style={styles.doseCardFoot}>
                      <View style={styles.inlineMeta}>
                        <Feather name="clock" size={13} color={colors.textMuted} />
                        <Text style={styles.doseTime}>{formatShortTime(dose.scheduledAt)}</Text>
                      </View>
                      <View style={styles.inlineMeta}>
                        <Text style={styles.doseActionLink}>Confirmar QR</Text>
                        <Feather name="chevron-right" size={14} color={colors.brand700} />
                      </View>
                    </View>
                  </Pressable>
                );
              })
            )}
          </View>
        )}

        {activeTab === 'alerts' && (
          <View style={styles.sectionStack}>
            <View style={styles.sectionRow}>
              <View>
                <Text style={styles.sectionTitle}>Alertas clínicas</Text>
                <Text style={styles.sectionSub}>
                  Dosis próximas, retrasadas o pendientes de dispensación.
                </Text>
              </View>
              <View
                style={[
                  styles.countPill,
                  alerts.length > 0 && { backgroundColor: colors.dangerBg },
                ]}
              >
                <Text
                  style={[
                    styles.countPillText,
                    alerts.length > 0 && { color: colors.dangerText },
                  ]}
                >
                  {alerts.length}
                </Text>
              </View>
            </View>

            {alerts.length === 0 ? (
              <View style={styles.emptyCard}>
                <Feather name="bell-off" size={28} color={colors.textMuted} />
                <Text style={styles.emptyTitle}>Sin alertas activas</Text>
                <Text style={styles.emptySub}>No existen retrasos ni avisos pendientes.</Text>
              </View>
            ) : (
              alerts.map((a) => {
                const isCritical = a.type !== 'PROXIMA';
                return (
                  <View
                    key={a.id}
                    style={[
                      styles.alertCard,
                      isCritical ? styles.alertCardDanger : styles.alertCardWarn,
                    ]}
                  >
                    <View style={styles.doseCardTop}>
                      <View style={styles.inlineMeta}>
                        <Feather
                          name="alert-triangle"
                          size={15}
                          color={isCritical ? colors.dangerText : colors.warningText}
                        />
                        <Text
                          style={[
                            styles.alertType,
                            { color: isCritical ? colors.dangerText : colors.warningText },
                          ]}
                        >
                          {a.type}
                        </Text>
                      </View>
                      {a.notifyPharmacy && (
                        <View style={[styles.statusBadge, styles.badgeWarn]}>
                          <Text style={[styles.statusBadgeText, styles.badgeTextWarn]}>
                            Farmacia
                          </Text>
                        </View>
                      )}
                    </View>
                    <Text style={styles.alertMeta}>
                      Dosis #{a.scheduledDoseId.slice(0, 8)} · {formatShortTime(a.triggeredAt)}
                    </Text>
                  </View>
                );
              })
            )}
          </View>
        )}

        {activeTab === 'profile' && (
          <View style={styles.sectionStack}>
            <View style={styles.card}>
              <View style={styles.profileRow}>
                <View style={styles.profileAvatar}>
                  <Text style={styles.profileAvatarText}>{getInitials(user.fullName)}</Text>
                </View>
                <View style={styles.flex1}>
                  <Text style={styles.cardTitle}>{user.fullName}</Text>
                  <Text style={styles.cardSubtitle}>{user.role} · @{user.username}</Text>
                </View>
              </View>

              <View style={styles.divider} />

              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Estado de red</Text>
                <Text style={styles.infoValue}>{isOnline ? 'En línea' : 'Sin conexión'}</Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Última sincronización</Text>
                <Text style={styles.infoValue}>
                  {lastSyncedAt ? formatShortTime(lastSyncedAt) : 'Sin sincronizar'}
                </Text>
              </View>

              <Pressable
                style={({ pressed }) => [styles.dangerOutlineBtn, pressed && styles.btnPressed]}
                onPress={() => void handleLogout()}
              >
                <Feather name="log-out" size={16} color={colors.dangerText} />
                <Text style={styles.dangerOutlineBtnText}>Cerrar sesión</Text>
              </Pressable>
            </View>

            <View style={styles.diagCard}>
              <Text style={styles.diagTitle}>Diagnóstico de conexión</Text>
              <Text style={styles.diagText}>Servidor: {API_BASE_URL}</Text>
              <Text style={styles.diagText}>Cierre automático por inactividad: 5 min</Text>
            </View>
          </View>
        )}
      </ScrollView>

      {/* Barra de navegación inferior */}
      <View style={styles.tabBar}>
        <Pressable
          style={styles.tabItem}
          onPress={() => {
            touchActivity();
            setActiveTab('doses');
          }}
        >
          <Feather
            name="clipboard"
            size={20}
            color={activeTab === 'doses' ? colors.brand700 : colors.textMuted}
          />
          <Text
            style={[styles.tabLabel, activeTab === 'doses' && styles.tabLabelActive]}
          >
            Dosis
          </Text>
        </Pressable>

        <Pressable
          style={styles.tabItem}
          onPress={() => {
            touchActivity();
            setActiveTab('alerts');
          }}
        >
          <View>
            <Feather
              name="bell"
              size={20}
              color={activeTab === 'alerts' ? colors.brand700 : colors.textMuted}
            />
            {alerts.length > 0 && (
              <View style={styles.tabBadge}>
                <Text style={styles.tabBadgeText}>{alerts.length}</Text>
              </View>
            )}
          </View>
          <Text
            style={[styles.tabLabel, activeTab === 'alerts' && styles.tabLabelActive]}
          >
            Alertas
          </Text>
        </Pressable>

        <Pressable
          style={styles.tabItem}
          onPress={() => {
            touchActivity();
            setActiveTab('profile');
          }}
        >
          <Feather
            name="user"
            size={20}
            color={activeTab === 'profile' ? colors.brand700 : colors.textMuted}
          />
          <Text
            style={[styles.tabLabel, activeTab === 'profile' && styles.tabLabelActive]}
          >
            Perfil
          </Text>
        </Pressable>
      </View>

      {/* Bottom Sheet / Modal de confirmación de dosis con QR */}
      <Modal
        visible={Boolean(selectedDose)}
        animationType="slide"
        transparent
        onRequestClose={() => {
          setSelectedDose(null);
          setScannerOpen(false);
        }}
      >
        <View style={styles.sheetBackdrop}>
          <View style={styles.sheetPanel}>
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeader}>
              <Text style={styles.cardTitle}>Confirmar administración</Text>
              <Pressable
                onPress={() => {
                  setSelectedDose(null);
                  setScannerOpen(false);
                }}
                hitSlop={8}
              >
                <Feather name="x" size={20} color={colors.textSecondary} />
              </Pressable>
            </View>

            {selectedDose && (
              <ScrollView contentContainerStyle={styles.sheetBody}>
                <View style={styles.summaryBox}>
                  <Text style={styles.dosePatient}>
                    {selectedDose.patientName ?? selectedDose.patientId}
                  </Text>
                  <Text style={styles.cardSubtitle}>
                    {selectedDose.medicationName ?? 'Medicamento'} · {selectedDose.doseMg} mg
                  </Text>
                </View>

                {scannerOpen ? (
                  <View style={styles.cameraBox}>
                    <CameraView
                      style={styles.flex1}
                      barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                      onBarcodeScanned={({ data }) => {
                        setScannedQr(data);
                        setScannerOpen(false);
                        showToast('success', `Pulsera QR leída: ${data}`);
                      }}
                    />
                    <View style={styles.cameraOverlay} pointerEvents="none">
                      <View style={styles.cameraReticle} />
                      <Text style={styles.cameraHint}>Alinee el QR de la pulsera dentro del marco</Text>
                    </View>
                  </View>
                ) : (
                  <Pressable
                    style={({ pressed }) => [styles.secondaryBtn, pressed && styles.btnPressed]}
                    onPress={() => void openQrScanner()}
                  >
                    <Feather name="camera" size={16} color={colors.brand700} />
                    <Text style={styles.secondaryBtnText}>Escanear pulsera QR con cámara</Text>
                  </Pressable>
                )}

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Código QR del paciente</Text>
                  <View style={styles.inputRow}>
                    <Feather name="maximize" size={16} color={colors.textMuted} />
                    <TextInput
                      style={styles.inputInner}
                      value={scannedQr}
                      onChangeText={setScannedQr}
                      placeholder="ej. SAMED-PAT-0001"
                      placeholderTextColor={colors.textMuted}
                    />
                  </View>
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Observaciones clínicas (opcional)</Text>
                  <View style={styles.inputRow}>
                    <Feather name="file-text" size={16} color={colors.textMuted} />
                    <TextInput
                      style={styles.inputInner}
                      value={notes}
                      onChangeText={setNotes}
                      placeholder="Notas de administración"
                      placeholderTextColor={colors.textMuted}
                    />
                  </View>
                </View>

                <Pressable
                  style={({ pressed }) => [
                    styles.primaryBtn,
                    (!gateStatus.allowed || busy) && styles.btnDisabled,
                    pressed && styles.btnPressed,
                  ]}
                  disabled={!gateStatus.allowed || busy}
                  onPress={() => void handleConfirmAdministration()}
                >
                  {busy ? (
                    <ActivityIndicator color={colors.textInverse} size="small" />
                  ) : (
                    <>
                      <Feather name="check-circle" size={16} color={colors.textInverse} />
                      <Text style={styles.primaryBtnText}>
                        {gateStatus.allowed
                          ? 'Confirmar administración'
                          : 'Bloqueado sin conexión'}
                      </Text>
                    </>
                  )}
                </Pressable>
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

      {/* Modal Step-up MFA */}
      <Modal
        visible={mfaPromptOpen}
        animationType="fade"
        transparent
        onRequestClose={() => setMfaPromptOpen(false)}
      >
        <View style={styles.centerBackdrop}>
          <View style={styles.mfaDialog}>
            <View style={styles.sheetHeader}>
              <View style={styles.inlineMeta}>
                <Feather name="shield" size={18} color={colors.brand700} />
                <Text style={styles.cardTitle}>Verificación MFA</Text>
              </View>
              <Pressable onPress={() => setMfaPromptOpen(false)} hitSlop={8}>
                <Feather name="x" size={18} color={colors.textSecondary} />
              </Pressable>
            </View>
            <Text style={styles.cardSubtitle}>
              Ingrese su código TOTP de 6 dígitos o un código de respaldo (XXXX-XXXX). Su sesión no
              se cerrará.
            </Text>
            <View style={styles.inputRow}>
              <Feather name="key" size={16} color={colors.textMuted} />
              <TextInput
                style={styles.inputInner}
                value={mfaCode}
                onChangeText={setMfaCode}
                autoCapitalize="characters"
                placeholder="123456 o ABCD-1234"
                placeholderTextColor={colors.textMuted}
              />
            </View>
            <Pressable
              style={({ pressed }) => [styles.primaryBtn, busy && styles.btnDisabled, pressed && styles.btnPressed]}
              disabled={busy}
              onPress={() => void handleVerifyMfa()}
            >
              <Text style={styles.primaryBtnText}>Verificar y continuar</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  loginContainer: { flex: 1, backgroundColor: colors.canvas },
  loginHero: {
    backgroundColor: colors.brand900,
    paddingHorizontal: spacing.xl,
    paddingTop: 36,
    paddingBottom: 28,
    gap: 8,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  brandIconBox: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: colors.brand700,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  loginBrandTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: colors.textInverse,
    letterSpacing: -0.3,
  },
  loginBrandSub: {
    fontSize: 13.5,
    color: 'rgba(255,255,255,0.8)',
    lineHeight: 19,
  },
  statusChip: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.full,
    marginTop: 6,
  },
  chipOnline: { backgroundColor: 'rgba(20, 184, 166, 0.2)' },
  chipOffline: { backgroundColor: 'rgba(220, 38, 38, 0.28)' },
  statusDot: { width: 7, height: 7, borderRadius: 999 },
  statusChipText: { color: colors.textInverse, fontSize: 12, fontWeight: '600' },
  loginBody: { padding: spacing.lg, gap: 14 },

  appContainer: { flex: 1, backgroundColor: colors.canvas },
  appHeader: {
    backgroundColor: colors.brand950,
    paddingHorizontal: spacing.lg,
    paddingTop: 14,
    paddingBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  headerBrandBadge: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: colors.brand700,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { color: colors.textInverse, fontSize: 16, fontWeight: '800' },
  headerSub: { color: 'rgba(255,255,255,0.72)', fontSize: 12 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  netPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.full,
  },
  netPillOnline: { backgroundColor: 'rgba(20, 184, 166, 0.2)' },
  netPillOffline: { backgroundColor: 'rgba(220, 38, 38, 0.28)' },
  netPillText: { color: colors.textInverse, fontSize: 11.5, fontWeight: '600' },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  screenContent: { padding: spacing.lg, gap: 12, paddingBottom: 24 },
  sectionStack: { gap: 12 },
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionTitle: { fontSize: 19, fontWeight: '800', color: colors.textPrimary },
  sectionSub: { fontSize: 12.5, color: colors.textMuted, marginTop: 2 },
  countPill: {
    minWidth: 30,
    height: 28,
    paddingHorizontal: 10,
    borderRadius: radius.full,
    backgroundColor: colors.brand100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countPillText: { fontSize: 13, fontWeight: '700', color: colors.brand900 },

  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    gap: 12,
  },
  cardTitle: { fontSize: 16, fontWeight: '700', color: colors.textPrimary },
  cardSubtitle: { fontSize: 13, color: colors.textMuted, lineHeight: 18 },

  fieldGroup: { gap: 5 },
  fieldLabel: { fontSize: 12.5, fontWeight: '600', color: colors.textSecondary },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: colors.borderDefault,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    minHeight: 46,
    backgroundColor: colors.subtle,
  },
  inputInner: { flex: 1, fontSize: 14.5, color: colors.textPrimary, paddingVertical: 10 },

  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.brand700,
    minHeight: 46,
    borderRadius: radius.md,
    paddingHorizontal: 16,
  },
  primaryBtnText: { color: colors.textInverse, fontSize: 14.5, fontWeight: '700' },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.brand50,
    borderWidth: 1,
    borderColor: colors.brand100,
    minHeight: 44,
    borderRadius: radius.md,
    paddingHorizontal: 14,
  },
  secondaryBtnText: { color: colors.brand700, fontSize: 13.5, fontWeight: '700' },
  dangerOutlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.dangerBg,
    borderWidth: 1,
    borderColor: colors.dangerBorder,
    minHeight: 44,
    borderRadius: radius.md,
    marginTop: 6,
  },
  dangerOutlineBtnText: { color: colors.dangerText, fontSize: 14, fontWeight: '700' },
  btnDisabled: { opacity: 0.5 },
  btnPressed: { opacity: 0.9, transform: [{ scale: 0.985 }] },

  doseCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    gap: 6,
  },
  cardPressed: { backgroundColor: colors.brand50, borderColor: colors.brand700 },
  doseCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  dosePatient: { fontSize: 15, fontWeight: '700', color: colors.textPrimary, flex: 1 },
  doseMed: { fontSize: 13.5, color: colors.textSecondary, fontWeight: '500' },
  doseCardFoot: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: colors.mutedSurface,
  },
  inlineMeta: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  doseTime: { fontSize: 12, color: colors.textMuted },
  doseActionLink: { fontSize: 12.5, fontWeight: '700', color: colors.brand700 },

  statusBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  badgeSuccess: { backgroundColor: colors.successBg, borderColor: colors.successBorder },
  badgeInfo: { backgroundColor: colors.infoBg, borderColor: colors.infoBorder },
  badgeWarn: { backgroundColor: colors.warningBg, borderColor: colors.warningBorder },
  statusBadgeText: { fontSize: 11, fontWeight: '700' },
  badgeTextSuccess: { color: colors.successText },
  badgeTextInfo: { color: colors.infoText },
  badgeTextWarn: { color: colors.warningText },

  alertCard: {
    borderRadius: radius.lg,
    padding: 14,
    borderWidth: 1,
    gap: 6,
  },
  alertCardDanger: { backgroundColor: colors.dangerBg, borderColor: colors.dangerBorder },
  alertCardWarn: { backgroundColor: colors.warningBg, borderColor: colors.warningBorder },
  alertType: { fontSize: 13, fontWeight: '800' },
  alertMeta: { fontSize: 12.5, color: colors.textSecondary },

  emptyCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.borderDefault,
    padding: 28,
    alignItems: 'center',
    gap: 6,
  },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: colors.textPrimary, marginTop: 4 },
  emptySub: { fontSize: 12.5, color: colors.textMuted, textAlign: 'center', lineHeight: 18 },

  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  toastSuccess: { backgroundColor: colors.successBg, borderColor: colors.successBorder },
  toastWarning: { backgroundColor: colors.warningBg, borderColor: colors.warningBorder },
  toastDanger: { backgroundColor: colors.dangerBg, borderColor: colors.dangerBorder },
  toastInfo: { backgroundColor: colors.infoBg, borderColor: colors.infoBorder },
  toastText: { flex: 1, fontSize: 12.5, fontWeight: '600', lineHeight: 17 },

  profileRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  profileAvatar: {
    width: 46,
    height: 46,
    borderRadius: 999,
    backgroundColor: colors.brand100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileAvatarText: { fontSize: 16, fontWeight: '800', color: colors.brand900 },
  divider: { height: 1, backgroundColor: colors.borderSubtle },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  infoLabel: { fontSize: 13, color: colors.textMuted },
  infoValue: { fontSize: 13, fontWeight: '600', color: colors.textPrimary },
  diagCard: {
    backgroundColor: colors.mutedSurface,
    borderRadius: radius.md,
    padding: 12,
    gap: 4,
  },
  diagTitle: { fontSize: 12, fontWeight: '700', color: colors.textSecondary },
  diagText: { fontSize: 11.5, color: colors.textMuted },

  tabBar: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
    paddingTop: 8,
    paddingBottom: 10,
  },
  tabItem: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3, minHeight: 44 },
  tabLabel: { fontSize: 11.5, fontWeight: '600', color: colors.textMuted },
  tabLabelActive: { color: colors.brand700, fontWeight: '700' },
  tabBadge: {
    position: 'absolute',
    top: -4,
    right: -10,
    minWidth: 17,
    height: 17,
    borderRadius: 999,
    backgroundColor: colors.dangerSolid,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  tabBadgeText: { color: '#FFFFFF', fontSize: 10, fontWeight: '800' },

  sheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(7, 38, 61, 0.5)',
    justifyContent: 'flex-end',
  },
  sheetPanel: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    maxHeight: '88%',
    paddingBottom: 20,
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 999,
    backgroundColor: colors.borderDefault,
    alignSelf: 'center',
    marginTop: 10,
    marginBottom: 6,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
  sheetBody: { padding: spacing.lg, gap: 14 },
  summaryBox: {
    backgroundColor: colors.brand50,
    borderWidth: 1,
    borderColor: colors.brand100,
    borderRadius: radius.md,
    padding: 12,
    gap: 3,
  },
  cameraBox: { height: 230, overflow: 'hidden', borderRadius: radius.md, position: 'relative' },
  cameraOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  cameraReticle: {
    width: 148,
    height: 148,
    borderRadius: 16,
    borderWidth: 3,
    borderColor: colors.accent500,
    backgroundColor: 'transparent',
  },
  cameraHint: {
    backgroundColor: 'rgba(7, 38, 61, 0.72)',
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '600',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.full,
  },

  centerBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(7, 38, 61, 0.55)',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  mfaDialog: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: 12,
  },
});
