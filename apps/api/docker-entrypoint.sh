#!/bin/sh
set -e

echo "[samed-api] Aplicando migraciones Prisma..."
npx prisma migrate deploy

if [ "$RUN_SEED_ON_BOOT" = "true" ]; then
  echo "[samed-api] Ejecutando seed sintetico..."
  npm run prisma:seed
fi

echo "[samed-api] Iniciando servidor NestJS..."
exec node dist/main.js
