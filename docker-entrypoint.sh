#!/bin/sh
set -e

echo "======================================================"
echo "🏰 WorldBuild Hub - Inicializando Container (MySQL)"
echo "======================================================"

mkdir -p "${UPLOAD_DIR:-/app/storage/uploads}"
mkdir -p "${BACKUP_DIR:-/app/storage/backups}"
mkdir -p /app/apps/web/public/uploads

echo "🛡️ Executando verificação de conexão, backup pré-migração e migrações MySQL..."
pnpm --filter @worldbuild/database db:deploy

echo "======================================================"
echo "✅ WorldBuild Hub pronto para uso!"
echo "🌐 Acesse no navegador: http://localhost:${PORT:-3000}"
echo "🔑 No primeiro acesso, conclua a configuração inicial em /setup"
echo "======================================================"

cd /app/apps/web
exec node node_modules/next/dist/bin/next start -H 0.0.0.0 -p "${PORT:-3000}"
