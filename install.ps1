# =========================================================================
# 🏰 WorldBuild Hub - Instalador Automático para Self-Hosting (Windows)
# Banco de Dados Padrão: MySQL 8.0
# =========================================================================

$ErrorActionPreference = "Stop"

Clear-Host
Write-Host "  __        __         _     _ ____        _ _     _   _   _       _     " -ForegroundColor Cyan
Write-Host "  \ \      / /__  _ __| | __| | __ ) _   _(_) | __| | | | | |_   _| |__  " -ForegroundColor Cyan
Write-Host "   \ \ /\ / / _ \| '__| |/ _` |  _ \| | | | | |/ _` | | |_| | | | | '_ \ " -ForegroundColor Cyan
Write-Host "    \ V  V / (_) | |  | | (_| | |_) | |_| | | | (_| | |  _  | |_| | |_) |" -ForegroundColor Cyan
Write-Host "     \_/\_/ \___/|_|  |_|\__,_|____/ \__,_|_|_|\__,_| |_| |_|\__,_|_.__/ " -ForegroundColor Cyan
Write-Host ""
Write-Host "Instalador Automático para Self-Hosting (Docker Compose + MySQL 8)" -ForegroundColor Yellow
Write-Host "========================================================================="
Write-Host ""

Write-Host "🔍 Verificando se o Docker Desktop está em execução..." -ForegroundColor Yellow

$dockerCmd = Get-Command docker -ErrorAction SilentlyContinue
if (-not $dockerCmd) {
    Write-Host "❌ Docker não foi encontrado no PATH do sistema." -ForegroundColor Red
    Exit 1
}

$dockerInfo = docker info 2>&1
if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ O serviço do Docker não parece estar rodando. Abra o Docker Desktop primeiro." -ForegroundColor Red
    Exit 1
}

Write-Host "✅ Docker Desktop detectado e ativo!" -ForegroundColor Green
Write-Host ""

$appPort = Read-Host "Porta para rodar o WorldBuild no host (Padrão: 3000)"
if ([string]::IsNullOrWhiteSpace($appPort)) { $appPort = "3000" }

$bytes = New-Object byte[] 32
(New-Object Security.Cryptography.RNGCryptoServiceProvider).GetBytes($bytes)
$randomSecret = [Convert]::ToBase64String($bytes) -replace '[^a-zA-Z0-9]', 'x'

$mysqlPassBytes = New-Object byte[] 18
(New-Object Security.Cryptography.RNGCryptoServiceProvider).GetBytes($mysqlPassBytes)
$mysqlPass = [Convert]::ToBase64String($mysqlPassBytes) -replace '[^a-zA-Z0-9]', 'm'
$mysqlRootPass = "root_" + $mysqlPass

Write-Host "`n📁 Criando diretórios persistentes para MySQL, mídias e backups..." -ForegroundColor Yellow
New-Item -ItemType Directory -Force -Path "./data/mysql" | Out-Null
New-Item -ItemType Directory -Force -Path "./data/uploads" | Out-Null
New-Item -ItemType Directory -Force -Path "./data/backups" | Out-Null

$envContent = @"
PORT=$appPort
NODE_ENV=production
SESSION_SECRET=$randomSecret

# Configuração MySQL 8.0
DATABASE_URL="mysql://worldbuild:${mysqlPass}@mysql:3306/worldbuild"
MYSQL_ROOT_PASSWORD=$mysqlRootPass
MYSQL_DATABASE=worldbuild
MYSQL_USER=worldbuild
MYSQL_PASSWORD=$mysqlPass
MYSQL_PORT=3306
"@
Set-Content -Path ".env" -Value $envContent -Encoding UTF8
Write-Host "✅ Configuração MySQL gravada no .env." -ForegroundColor Green

Write-Host "`n🚀 Subindo containers com Docker Compose..." -ForegroundColor Cyan
& docker compose up -d --build

Write-Host "`n=========================================================================" -ForegroundColor Green
Write-Host "🎉 WorldBuild Hub instalado e iniciado com sucesso!" -ForegroundColor Green
Write-Host "=========================================================================" -ForegroundColor Green
Write-Host ""
Write-Host "🌐 Conclua o Setup Inicial do Administrador em: " -NoNewline
Write-Host "http://localhost:$appPort/setup" -ForegroundColor Cyan
Write-Host "========================================================================="
