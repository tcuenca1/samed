# Infraestructura local de SAMed (`CI-607`)

Guía reproducible para levantar la base de datos PostgreSQL 16 y el servidor mock de OpenAPI (`CI-605`).

## 1. Requisitos previos

- Docker Desktop / Docker Engine con `docker compose` v2.
- Node.js 20+ (solo si ejecutas el mock Prism vía `npx`).

## 2. Preparación de variables de entorno

Copia `.env.example` (`CI-608`) a `.env` en la raíz del repositorio y ajusta los valores locales (nunca subas `.env` a Git):

```bash
cp .env.example .env
```

En Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

## 3. Levantar PostgreSQL 16

Desde la raíz del repositorio:

```bash
docker compose -f infra/docker-compose.yml --env-file .env up -d postgres
```

Verificar que el contenedor pase el healthcheck (`healthy`):

```bash
docker compose -f infra/docker-compose.yml --env-file .env ps
```

Prueba directa de conectividad con `pg_isready`:

```bash
docker exec samed-postgres pg_isready -U samed -d samed
```

Para detener los servicios conservando los datos del volumen `samed_pgdata`:

```bash
docker compose -f infra/docker-compose.yml --env-file .env down
```

## 4. Verificación de salud de la API (`MET-001`)

Cuando la API NestJS esté en ejecución en `http://localhost:3000`:

```bash
curl -i http://localhost:3000/health
```

Debe responder `200 OK` con `"status": "ok"` y `"database": "up"`.

## 5. Levantar mock de OpenAPI (`CI-605`)

Opción A — Con `npx` desde la raíz del repositorio:

```bash
npx @stoplight/prism-cli mock packages/shared/openapi.yaml -p 4010
```

Opción B — Con Docker Compose (perfil `mock`):

```bash
docker compose -f infra/docker-compose.yml --env-file .env --profile mock up -d openapi-mock
```

Verificación rápida del mock:

```bash
curl -i http://localhost:4010/health
```
