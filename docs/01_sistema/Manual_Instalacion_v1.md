# Manual de Instalación y Operación Local — SAMed

ID: `CI-106` · Versión: `v1` · Fecha: `2026-12-15` · Responsable: `Germán` · Datos 100 % sintéticos

---

## 1. Requisitos previos

- **Node.js 20+** (probado en Node.js 24 LTS) y **npm 10+**
- **Docker Desktop** con soporte `docker compose`
- **Git**

---

## 2. Configuración inicial

1. Copiar el archivo de variables de entorno:
   ```bash
   cp .env.example .env
   ```
   *(Nunca subir `.env` al repositorio; está bloqueado por `.gitignore` y `gitleaks`.)*

2. Levantar PostgreSQL 16 y el servicio mock local de interacciones (`RF-028`/`RF-029`):
   ```bash
   docker compose -f infra/docker-compose.yml --env-file .env up -d postgres interactions-mock
   ```

---

## 3. Compilar paquete compartido (`packages/shared`)

```bash
cd packages/shared
npm install
npm run build
```

---

## 4. Migrar base de datos, cargar seed sintético y levantar API (`apps/api`)

```bash
cd apps/api
npm install
npx prisma generate
npx prisma migrate deploy
npm run prisma:seed
npm run build
npm start
```

Verificar salud de la API y base de datos (`RF-037`, `MET-001`):
```bash
curl http://localhost:3000/health
```
Respuesta esperada: HTTP `200 OK` con `{"status":"ok","components":{"api":"up","database":"up"}}`.

### Usuarios sintéticos iniciales (`prisma/seed.ts`)

Contraseña sintética por defecto en local (`SEED_DEFAULT_PASSWORD`): `Samed2026!`

| Usuario | Rol | Uso |
|---|---|---|
| `admin.samed` | `ADMINISTRADOR` | Gestión de usuarios y admisión de pacientes (sin datos clínicos `RNF-108`) |
| `medico.samed` | `MEDICO` | Alergias, prescripciones, emisión y suspensión |
| `farmacia.samed` | `FARMACEUTICO` | Validación, catálogo de medicamentos, lotes y dispensación |
| `enfermeria.samed` | `ENFERMERIA` | Dosis pendientes, alertas, administración `PN-05` con QR y omisión |
| `auditor.samed` | `AUDITOR` | Consulta de auditoría en solo lectura y tablero operativo |

---

## 5. Ejecución completa en Docker (opcional)

```bash
docker compose -f infra/docker-compose.yml --env-file .env --profile full up -d --build
```

---

## 6. Pruebas automatizadas

```bash
cd apps/api
npm test
```
