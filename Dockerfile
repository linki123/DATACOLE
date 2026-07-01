# syntax=docker/dockerfile:1
# Imagen multi-stage para Next.js 16 (salida standalone). Provider-agnóstica.
# NOTA: las migraciones NO se ejecutan aquí; se aplican en un paso de release
# separado (`npm run migrate:deploy`) para evitar que varias réplicas migren a la vez.

# 1) Dependencias
FROM node:20-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# 2) Build
FROM node:20-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
# Placeholders SOLO para el build (Prisma genera el cliente sin conectar; las páginas
# son dinámicas y no se prerenderizan). Los valores REALES se inyectan en runtime.
ENV DATABASE_URL="postgresql://build:build@localhost:5432/build?schema=public"
ENV AUTH_SECRET="build-time-placeholder-not-used-at-runtime"
RUN npm run build

# 3) Runner (standalone, usuario no root)
FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
RUN addgroup -g 1001 -S nodejs && adduser -S nextjs -u 1001
COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
# Esquema + migraciones disponibles para el job de release (migrate deploy).
COPY --from=builder --chown=nextjs:nodejs /app/prisma ./prisma
USER nextjs
EXPOSE 3000
# Health check del contenedor (no expone secretos).
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.status===200?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server.js"]
