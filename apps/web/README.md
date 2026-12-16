# SAMed Web (CI-602)

Aplicación web de SAMed en React + Vite + TypeScript. Consume la misma API que describe `packages/shared/openapi.yaml`.

## Uso

```bash
cd apps/web
cp .env.example .env      # VITE_API_URL: Prism http://localhost:4010 o API real http://localhost:3000
npm ci
npm run dev               # http://localhost:5173
npm test -- --run         # pruebas unitarias TC-001..020
npm run build             # tsc + vite build
```

## Vistas por rol

| Rol | Vistas |
|---|---|
| ADMINISTRADOR | Usuarios y roles; admisión de pacientes (sin datos clínicos, RNF-002) |
| MEDICO | Pacientes y alergias; crear, emitir y suspender prescripciones; historial |
| FARMACEUTICO | Validar/rechazar con consulta de interacciones y confirmación manual; catálogo; lotes; dispensación; alertas |
| ENFERMERIA | Dosis pendientes con filtros; administrar con QR; omitir con motivo; alertas |
| AUDITOR | Auditoría de solo lectura con filtros; tablero |

## Notas

- La interfaz solo oculta menús según `PERMISOS_POR_ROL`; la autorización real es del servidor.
- Los formularios validan con los mismos esquemas Zod de `@samed/shared` (se importan desde `packages/shared/src` mediante alias de Vite/TypeScript).
- La sesión (token) se guarda en `sessionStorage` y se cierra al expirar o ante un 401.
- No hay secretos en el repositorio: solo `.env.example`.
