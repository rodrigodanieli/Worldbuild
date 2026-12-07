#!/usr/bin/env bash
# =========================================================================
# 🏰 WorldBuild Hub - Instalador Automático para Self-Hosting (MySQL 8)
# =========================================================================

set -e

CYAN='\033[0;36m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
BOLD='\033[1m'
NC='\033[0m'

if ! command -v docker >/dev/null 2>&1; then
    echo -e "${RED}❌ Docker não foi encontrado no sistema.${NC}"
    exit 1
fi

read -rp "Porta para rodar o WorldBuild no host (Padrão: 3000): " APP_PORT
APP_PORT=${APP_PORT:-3000}

RANDOM_SECRET=$(head /dev/urandom | tr -dc A-Za-z0-9 | head -c 40 2>/dev/null || date +%s | sha256sum | head -c 40)
MYSQL_PASS=$(head /dev/urandom | tr -dc A-Za-z0-9 | head -c 24 2>/dev/null || echo "wb_mysql_$(date +%s)")
MYSQL_ROOT_PASS="root_${MYSQL_PASS}"

mkdir -p ./data/mysql ./data/uploads ./data/backups

cat <<EOF > .env
PORT=${APP_PORT}
NODE_ENV=production
SESSION_SECRET=${RANDOM_SECRET}

# Configuração MySQL 8.0
DATABASE_URL="mysql://worldbuild:${MYSQL_PASS}@mysql:3306/worldbuild"
MYSQL_ROOT_PASSWORD=${MYSQL_ROOT_PASS}
MYSQL_DATABASE=worldbuild
MYSQL_USER=worldbuild
MYSQL_PASSWORD=${MYSQL_PASS}
MYSQL_PORT=3306
EOF

echo -e "${CYAN}🚀 Subindo containers MySQL 8 + WorldBuild Hub...${NC}"
docker compose up -d --build

echo -e "\n${GREEN}=========================================================================${NC}"
echo -e "${GREEN}${BOLD}🎉 WorldBuild Hub instalado e iniciado com sucesso!${NC}"
echo -e "🌐 Conclua o Setup Inicial do Administrador em: ${CYAN}${BOLD}http://localhost:${APP_PORT}/setup${NC}"
echo -e "${GREEN}=========================================================================${NC}"
