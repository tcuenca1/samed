/**
 * Tokens de diseño compartidos de SAMed (paridad visual Web <-> Móvil).
 * Basado en el sistema clínico: azul marino institucional + acento teal + semántica WCAG AA.
 */
export const colors = {
  brand950: '#07263D',
  brand900: '#0B3B5E',
  brand700: '#0E5A8A',
  brand600: '#136FA8',
  brand100: '#E0F0FB',
  brand50: '#F0F7FD',

  accent600: '#0D7A6F',
  accent500: '#14B8A6',
  accent50: '#ECFDF5',

  canvas: '#F4F7FA',
  surface: '#FFFFFF',
  subtle: '#F8FAFC',
  mutedSurface: '#EEF2F6',

  textPrimary: '#0F172A',
  textSecondary: '#334155',
  textMuted: '#64748B',
  textInverse: '#FFFFFF',

  borderSubtle: '#E2E8F0',
  borderDefault: '#CBD5E1',

  successBg: '#ECFDF5',
  successBorder: '#A7F3D0',
  successText: '#065F46',
  successSolid: '#10B981',

  warningBg: '#FFFBEB',
  warningBorder: '#FDE68A',
  warningText: '#92400E',
  warningSolid: '#F59E0B',

  dangerBg: '#FEF2F2',
  dangerBorder: '#FECACA',
  dangerText: '#991B1B',
  dangerSolid: '#DC2626',

  infoBg: '#EFF6FF',
  infoBorder: '#BFDBFE',
  infoText: '#1E40AF',
  infoSolid: '#2563EB',
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  full: 999,
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
} as const;
