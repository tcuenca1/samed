FROM node:22-alpine AS builder
WORKDIR /workspace

COPY packages/shared/package*.json ./packages/shared/
COPY packages/shared/tsconfig.json ./packages/shared/
COPY packages/shared/src ./packages/shared/src
RUN cd packages/shared && npm install && npm run build

COPY apps/api/package*.json ./apps/api/
COPY apps/api/tsconfig.json ./apps/api/
COPY apps/api/nest-cli.json ./apps/api/
COPY apps/api/prisma ./apps/api/prisma
RUN cd apps/api && npm install && npx prisma generate

COPY apps/api/src ./apps/api/src
RUN cd apps/api && npm run build

FROM node:22-alpine
WORKDIR /workspace/apps/api
ENV NODE_ENV=production

COPY --from=builder /workspace/packages/shared /workspace/packages/shared
COPY --from=builder /workspace/apps/api/node_modules ./node_modules
COPY --from=builder /workspace/apps/api/dist ./dist
COPY --from=builder /workspace/apps/api/prisma ./prisma
COPY --from=builder /workspace/apps/api/src ./src
COPY --from=builder /workspace/apps/api/tsconfig.json ./tsconfig.json
COPY --from=builder /workspace/apps/api/package.json ./package.json
COPY apps/api/docker-entrypoint.sh ./docker-entrypoint.sh
RUN sed -i 's/\r$//' ./docker-entrypoint.sh && chmod +x ./docker-entrypoint.sh

EXPOSE 3000
CMD ["./docker-entrypoint.sh"]
