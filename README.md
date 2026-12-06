# SAMed — Sistema de Administración Segura de Medicamentos

[![Licencia: MIT](https://img.shields.io/badge/Licencia-MIT-blue.svg?style=flat)](./LICENSE)
[![NestJS](https://img.shields.io/badge/NestJS-API-E0234E.svg?style=flat)](https://nestjs.com/)
[![React](https://img.shields.io/badge/React-Web-61DAFB.svg?style=flat)](https://react.dev/)
[![Expo](https://img.shields.io/badge/Expo-Android-000020.svg?style=flat)](https://expo.dev/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-DB-4169E1.svg?style=flat)](https://www.postgresql.org/)

Proyecto final de Ingeniería de Software II enfocado en un sistema de misión crítica para la administración segura de medicamentos *(hospital ficticio con datos sintéticos)*.

---

## Arquitectura y convenciones

- **Stack:** NestJS + PostgreSQL (`apps/api`), React (`apps/web`), React Native / Expo para Android (`apps/mobile`) y esquemas compartidos con Zod (`packages/shared`).
- **Reglas del repositorio:** consultar `AGENTS.md`, `docs/07_configuracion/Plan_GC_v0.md` y `docs/07_configuracion/Convencion_IDs.md`.
- **Flujo de ramas y etiquetas:** `main` (líneas base), `develop`, `feat/*`, `fix/*`, `docs/*`, `rfc/*`. Tags: `lb-req-1.0`, `lb-esp-1.0`, `v1.0.0`, `v1.1.0`.
- **Seguridad:** nunca almacenar secretos en el repositorio; utilizar únicamente `.env.example`.

---

## Estructura del proyecto

```text
samed/
├── apps/
│   ├── api/        # Backend NestJS + PostgreSQL
│   ├── web/        # Aplicación web en React
│   └── mobile/     # Aplicación móvil Android (React Native / Expo)
├── packages/
│   └── shared/     # Tipos y validaciones compartidas con Zod
├── db/             # Scripts y migraciones de base de datos
├── infra/          # Configuración de infraestructura
├── scripts/        # Automatización y utilidades
├── docs/           # Documentación del proyecto (01…14)
└── evidencias/     # Evidencias de verificación y pruebas
```

---

## Licencia y autoría

Distribuido bajo licencia **MIT**. Consulta el archivo [LICENSE](./LICENSE) para más detalles.

Desarrollado por **Terry Cuenca** ([@tcuenca1](https://github.com/tcuenca1), líder) junto a [@German1450](https://github.com/German1450), [@TheBat849](https://github.com/TheBat849) y [@JuanPaladinesCoding](https://github.com/JuanPaladinesCoding).
