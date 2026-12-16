import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// La web usa directamente el código fuente de packages/shared (esquemas Zod y
// matriz de permisos), así `npm ci` en apps/web basta para compilar y probar.
const shared = fileURLToPath(new URL('../../packages/shared/src/index.ts', import.meta.url));
const zod = fileURLToPath(new URL('./node_modules/zod', import.meta.url));

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@samed/shared': shared, zod } },
  server: { port: 5173 },
  test: { environment: 'node', include: ['src/__tests__/**/*.test.{ts,tsx}'] },
});
