# syntax=docker/dockerfile:1
FROM node:22-bookworm-slim AS base

# Dependências essenciais do sistema para Prisma (OpenSSL) e Next.js
RUN apt-get update && apt-get install -y --no-install-recommends \
    openssl \
    ca-certificates \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Instala o gerenciador de pacotes pnpm correspondente ao monorepo
RUN npm install -g pnpm@10.0.0

WORKDIR /app

# -------------------------------------------------------------
# Estágio de Compilação (Builder)
# -------------------------------------------------------------
FROM base AS builder

COPY package.json pnpm-workspace.yaml pnpm-lock.yaml turbo.json ./
COPY packages ./packages
COPY apps/web ./apps/web
COPY apps/server/package.json ./apps/server/package.json

RUN pnpm install --frozen-lockfile

ENV NODE_ENV=production
# URL sintática apenas para geração estática do Prisma Client e compilação do Next.js
ENV DATABASE_URL="mysql://build:build@127.0.0.1:3306/worldbuild"

# Gera o Prisma Client e compila apenas o grafo do @worldbuild/web
RUN pnpm build

# -------------------------------------------------------------
# Estágio Final de Execução (Runner)
# -------------------------------------------------------------
FROM base AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"
ENV UPLOAD_DIR="/app/storage/uploads"
ENV BACKUP_DIR="/app/storage/backups"

COPY --from=builder /app ./

COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN sed -i 's/\r$//' /usr/local/bin/docker-entrypoint.sh && \
    chmod +x /usr/local/bin/docker-entrypoint.sh

RUN mkdir -p /app/storage/uploads && \
    mkdir -p /app/storage/backups && \
    mkdir -p /app/apps/web/public/uploads

EXPOSE 3000

ENTRYPOINT ["docker-entrypoint.sh"]
