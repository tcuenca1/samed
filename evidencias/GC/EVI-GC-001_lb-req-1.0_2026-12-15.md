# Evidencia EVI-GC-001 — Cierre de línea base `lb-req-1.0`

- **ID:** `EVI-GC-001`
- **Tipo:** `GC` (Gestión de Configuración)
- **Versión evaluada:** `lb-req-1.0` (rama `develop` `d47d8f2` + PR de cierre hacia `main`)
- **Fecha:** 2026-12-15
- **Ambiente:** GitHub (`https://github.com/tcuenca1/samed`) + Docker Desktop 29.7.2 (Windows)
- **IDs respaldados:** `CI-801`, `CI-802`, `CI-803`, `CI-806`, `CI-808`, `RNF-014`
- **Estado:** Válida

## 1. Protección de ramas verificada (`Plan GC §11`)

Comandos ejecutados:
```bash
gh api repos/tcuenca1/samed/branches/main/protection
gh api repos/tcuenca1/samed/branches/develop/protection
```
Resultado obtenido en ambas ramas (`main` y `develop`):
- `required_status_checks.contexts`: `["secretos"]` (`gitleaks`)
- `required_pull_request_reviews`: habilitado (PR obligatorio)
- `allow_force_pushes.enabled`: `false`
- `allow_deletions.enabled`: `false`
- `enforce_admins.enabled`: `false` (bypass de administrador para `tcuenca1` según acuerdo del equipo)

## 2. Pull Requests integrados en `develop` para `lb-req-1.0`

| PR | Rama | Autor principal | CI (`secretos`) | Estado |
|---|---|---|---|---|
| #2 | `docs/reglas-commits` | `@tcuenca1` | SUCCESS | MERGED |
| #3 | `docs/contexto-proyecto` | `@tcuenca1` | SUCCESS | MERGED |
| #4 | `claude/project-thread-c4tp0w` | `@tcuenca1` | SUCCESS | MERGED |
| #5 | `docs/requisitos-catalogo` | `@JuanPaladinesCoding` | SUCCESS | MERGED |
| #6 | `docs/seguridad-rnf` | `@TheBat849` (subido por `@tcuenca1`) | SUCCESS | MERGED |
| #7 | `docs/gestion-config` | `@tcuenca1` | SUCCESS | MERGED |
| #8 | `docs/arquitectura-datos` | `@German1450` (subido por `@tcuenca1`) | SUCCESS | MERGED |

## 3. Verificaciones técnicas de soporte
- PostgreSQL 16 (`infra/docker-compose.yml`): levantado con `docker compose --env-file .env.example up -d postgres` → OK.
- Mock OpenAPI (`packages/shared/openapi.yaml` con `stoplight/prism:5 --no-multiprocess`): `GET http://localhost:4010/health` → `HTTP 200 OK`.
- Matriz maestra congelada en `docs/11_matrices/lb-req-1.0/Matriz_Maestra_lb-req-1.0.xlsx` (62 requisitos/reglas + 13 activos).
