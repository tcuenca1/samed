import React, { useEffect, useState } from 'react';
import {
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { StatusBar } from 'expo-status-bar';

const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL ?? 'http://10.0.2.2:3000/api/v1';

export default function App(): React.JSX.Element {
  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [statusMessage, setStatusMessage] = useState<string>(
    'Lista para conectar a la API de SAMed.'
  );

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      const connected = Boolean(
        state.isConnected && state.isInternetReachable !== false
      );
      setIsOnline(connected);
    });

    return () => {
      unsubscribe();
    };
  }, []);

  const handleCheckConnection = (): void => {
    if (!isOnline) {
      setStatusMessage(
        'Sin conexión: la confirmación de dosis está bloqueada (RNF-015).'
      );
      return;
    }

    setStatusMessage(
      `Conectividad activa. Endpoint configurado: ${API_BASE_URL}`
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Text style={styles.badge}>CI-603 · Android 11+ (API 30)</Text>
          <Text style={styles.title}>SAMed Enfermería</Text>
          <Text style={styles.subtitle}>
            Administración segura de medicamentos junto a la cama del paciente
          </Text>
        </View>

        <View
          style={[
            styles.banner,
            isOnline ? styles.bannerOnline : styles.bannerOffline,
          ]}
        >
          <Text style={styles.bannerTitle}>
            {isOnline
              ? 'Estado de red: En línea'
              : 'Estado de red: Sin conexión (RNF-015)'}
          </Text>
          <Text style={styles.bannerText}>
            {isOnline
              ? 'Conexión disponible para consultar dosis y confirmar PN-05 en servidor.'
              : 'Solo lectura de última caché disponible. Confirmar administraciones está bloqueado.'}
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>PN-05 · Administración de dosis</Text>
          <Text style={styles.cardText}>
            Flujo preparado para lectura de pulsera QR (RN-005), verificación en
            servidor de RN-001 a RN-006 y auditoría atómica.
          </Text>
          <Pressable
            style={[
              styles.button,
              !isOnline && styles.buttonDisabled,
            ]}
            disabled={!isOnline}
            onPress={handleCheckConnection}
          >
            <Text style={styles.buttonText}>
              {isOnline
                ? 'Verificar enlace con API SAMed'
                : 'Confirmación bloqueada sin conexión'}
            </Text>
          </Pressable>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>PN-06 · Dosis pendientes y alertas</Text>
          <Text style={styles.cardText}>
            Notificaciones de dosis próximas (RF-026) y alertas de atraso
            (RF-027) integradas con expo-notifications.
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Seguridad en dispositivo compartido</Text>
          <Text style={styles.cardText}>
            • Almacenamiento seguro de JWT con expo-secure-store (RNF-111).{'\n'}
            • Sin registro de tokens ni datos clínicos en logs.{'\n'}
            • Cierre automático por inactividad y revocación en servidor
            (RNF-103).
          </Text>
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerLabel}>API configurada:</Text>
          <Text style={styles.footerValue}>{API_BASE_URL}</Text>
          <Text style={styles.statusNote}>{statusMessage}</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F4F7FA',
  },
  content: {
    padding: 20,
    gap: 16,
  },
  header: {
    gap: 6,
    marginBottom: 4,
  },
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
  title: {
    fontSize: 26,
    fontWeight: '700',
    color: '#0F172A',
  },
  subtitle: {
    fontSize: 14,
    color: '#475569',
    lineHeight: 20,
  },
  banner: {
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    gap: 4,
  },
  bannerOnline: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  bannerOffline: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  bannerTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  bannerText: {
    fontSize: 13,
    color: '#334155',
    lineHeight: 18,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 10,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
  },
  cardText: {
    fontSize: 13,
    color: '#475569',
    lineHeight: 19,
  },
  button: {
    backgroundColor: '#0F766E',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  buttonDisabled: {
    backgroundColor: '#94A3B8',
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  footer: {
    padding: 12,
    borderRadius: 10,
    backgroundColor: '#E2E8F0',
    gap: 4,
  },
  footerLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  footerValue: {
    fontSize: 12,
    color: '#0F172A',
  },
  statusNote: {
    fontSize: 12,
    color: '#475569',
    marginTop: 4,
  },
});
