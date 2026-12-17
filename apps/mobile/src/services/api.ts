import * as SecureStore from 'expo-secure-store';

export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL ?? 'http://10.0.2.2:3000';

const TOKEN_STORAGE_KEY = 'samed_access_token';

export interface MobileUser {
  id: string;
  username: string;
  fullName: string;
  role: string;
}

export interface PendingDoseItem {
  id: string;
  prescriptionId: string;
  patientId: string;
  patientName?: string;
  ward?: string | null;
  bed?: string | null;
  medicationName?: string;
  status: string;
  doseMg: number;
  scheduledAt: string;
}

export interface AlertItem {
  id: string;
  scheduledDoseId: string;
  patientId: string;
  type: 'PROXIMA' | 'ATRASADA' | 'ATRASADA_SIN_DISPENSAR';
  notifyPharmacy: boolean;
  triggeredAt: string;
}

export class ApiError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export async function saveToken(token: string): Promise<void> {
  await SecureStore.setItemAsync(TOKEN_STORAGE_KEY, token);
}

export async function getToken(): Promise<string | null> {
  return SecureStore.getItemAsync(TOKEN_STORAGE_KEY);
}

export async function clearToken(): Promise<void> {
  await SecureStore.deleteItemAsync(TOKEN_STORAGE_KEY);
}

async function requestJson<T>(
  path: string,
  options: RequestInit & { token?: string | null } = {},
): Promise<T> {
  const { token, headers, ...rest } = options;
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...rest,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(headers ?? {}),
    },
  });

  const body = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (!response.ok) {
    throw new ApiError(
      response.status,
      typeof body.code === 'string' ? body.code : 'API_ERROR',
      typeof body.message === 'string'
        ? body.message
        : `Error HTTP ${response.status}`,
    );
  }
  return body as T;
}

export async function loginApi(
  username: string,
  password: string,
): Promise<{ accessToken: string; expiresInSeconds: number; user: MobileUser }> {
  const data = await requestJson<{
    accessToken: string;
    expiresInSeconds: number;
    user: MobileUser;
  }>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
  await saveToken(data.accessToken);
  return data;
}

export async function logoutApi(): Promise<void> {
  const token = await getToken();
  try {
    if (token) {
      await requestJson('/auth/logout', { method: 'POST', token });
    }
  } finally {
    await clearToken();
  }
}

export async function fetchPendingDoses(): Promise<PendingDoseItem[]> {
  const token = await getToken();
  return requestJson<PendingDoseItem[]>('/doses/pending', { method: 'GET', token });
}

export async function fetchAlerts(): Promise<AlertItem[]> {
  const token = await getToken();
  return requestJson<AlertItem[]>('/alerts', { method: 'GET', token });
}

export async function verifyMfaApi(
  code: string,
): Promise<{
  stepUpActive: boolean;
  method: 'TOTP' | 'BACKUP_CODE';
  mfaVerifiedUntil: string;
  backupCodesRemaining: number;
}> {
  const token = await getToken();
  return requestJson('/auth/mfa/verify', {
    method: 'POST',
    token,
    body: JSON.stringify({ code: code.trim() }),
  });
}

export async function administerDoseApi(
  doseId: string,
  scannedQrCode: string,
  notes?: string,
): Promise<Record<string, unknown>> {
  const token = await getToken();
  return requestJson<Record<string, unknown>>(`/doses/${doseId}/administer`, {
    method: 'POST',
    token,
    body: JSON.stringify({
      scannedQrCode: scannedQrCode.trim(),
      ...(notes?.trim() ? { notes: notes.trim() } : {}),
    }),
  });
}
