export const fmtDate = (iso?: string): string => (iso ? new Date(iso).toLocaleString('es-EC') : '—');
export const toIso = (local: string): string | undefined => (local ? new Date(local).toISOString() : undefined);
export const today = (): string => new Date().toISOString().slice(0, 10);
export const daysAgo = (n: number): string => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);
