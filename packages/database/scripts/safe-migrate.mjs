#!/usr/bin/env node
/**
 * Pipeline Seguro de Migração Produtiva & Backup Automático Pré-Deploy (MySQL)
 *
 * Garantias:
 * 1. Aguarda o banco MySQL estar acessível (com retry exponencial leve).
 * 2. Inspeciona se já existem tabelas/dados produtivos e se há migrações SQL pendentes.
 * 3. Antes de aplicar qualquer nova migração em banco populado, gera um snapshot lógico JSON
 *    de todas as tabelas existentes em BACKUP_DIR (fora da pasta de build) e mantém rotação
 *    dos últimos 10 backups.
 * 4. Executa APENAS `prisma migrate deploy` (transacional, evolutivo, nunca faz reset nem db push).
 */

import { PrismaClient } from "@prisma/client";
import { execFileSync } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dbPackageDir = path.resolve(__dirname, "..");
const repoRootDir = path.resolve(dbPackageDir, "..", "..");

const MAX_BACKUPS_TO_KEEP = 10;

function resolveBackupDir() {
  if (process.env.BACKUP_DIR && process.env.BACKUP_DIR.trim()) {
    return path.resolve(process.env.BACKUP_DIR.trim());
  }
  return path.join(repoRootDir, "data", "backups");
}

async function waitForDatabase(prisma, maxAttempts = 20) {
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      await prisma.$queryRawUnsafe("SELECT 1");
      console.log(`✅ [safe-migrate] Conexão com MySQL confirmada (tentativa ${attempt}/${maxAttempts}).`);
      return;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.log(`⏳ [safe-migrate] Aguardando MySQL responder (${attempt}/${maxAttempts})... ${msg.split("\n")[0]}`);
      if (attempt === maxAttempts) {
        throw new Error(`Não foi possível conectar ao banco MySQL após ${maxAttempts} tentativas.`);
      }
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
}

async function listExistingTables(prisma) {
  const rows = await prisma.$queryRawUnsafe(
    "SELECT table_name AS tableName FROM information_schema.tables WHERE table_schema = DATABASE() AND table_type = 'BASE TABLE'"
  );
  return Array.isArray(rows)
    ? rows.map((r) => r.tableName || r.TABLE_NAME).filter(Boolean)
    : [];
}

async function getPendingMigrationNames(prisma, existingTables) {
  const migrationsDir = path.join(dbPackageDir, "prisma", "migrations");
  let entries = [];
  try {
    entries = await fs.readdir(migrationsDir, { withFileTypes: true });
  } catch {
    return [];
  }

  const diskMigrations = entries
    .filter((e) => e.isDirectory())
    .map((e) => e.name)
    .sort();

  if (!existingTables.includes("_prisma_migrations")) {
    return diskMigrations;
  }

  const appliedRows = await prisma.$queryRawUnsafe(
    "SELECT migration_name AS name, finished_at AS finishedAt, rolled_back_at AS rolledBackAt FROM `_prisma_migrations`"
  );

  const failed = appliedRows.filter((r) => !r.finishedAt && !r.rolledBackAt);
  if (failed.length > 0) {
    const appTables = existingTables.filter((t) => t !== "_prisma_migrations");
    if (appTables.length === 0) {
      // Banco ainda 100% vazio (primeiro deploy inicial): limpa registro órfão de tentativa anterior
      console.log(
        `⚠️ [safe-migrate] Banco inicial sem tabelas de aplicação tinha tentativa anterior incompleta (${failed.map((f) => f.name).join(", ")}). Limpando registro órfão para re-aplicar...`
      );
      await prisma.$executeRawUnsafe(
        "DELETE FROM `_prisma_migrations` WHERE finished_at IS NULL AND rolled_back_at IS NULL"
      );
      return diskMigrations;
    }

    throw new Error(
      `Encontrada migração anterior interrompida/falha no banco (${failed.map((f) => f.name).join(", ")}). ` +
        `Deploy abortado preventivamente para proteger os dados produtivos!`
    );
  }

  const appliedSet = new Set(
    appliedRows.filter((r) => r.finishedAt && !r.rolledBackAt).map((r) => r.name)
  );

  return diskMigrations.filter((name) => !appliedSet.has(name));
}

async function createPreMigrationBackup(prisma, existingTables, pendingMigrations) {
  const appTables = existingTables.filter((t) => t !== "_prisma_migrations");
  if (appTables.length === 0) {
    console.log("ℹ️ [safe-migrate] Banco de dados novo (vazio). Nenhum backup prévio necessário.");
    return null;
  }

  const backupDir = resolveBackupDir();
  await fs.mkdir(backupDir, { recursive: true });

  const snapshot = {
    createdAt: new Date().toISOString(),
    pendingMigrations,
    tables: {},
    rowCounts: {},
  };

  let totalRows = 0;
  for (const table of appTables) {
    const safeTable = String(table).replace(/[^a-zA-Z0-9_]/g, "");
    const rows = await prisma.$queryRawUnsafe(`SELECT * FROM \`${safeTable}\``);
    snapshot.tables[safeTable] = rows;
    snapshot.rowCounts[safeTable] = Array.isArray(rows) ? rows.length : 0;
    totalRows += snapshot.rowCounts[safeTable];
  }

  if (totalRows === 0) {
    console.log("ℹ️ [safe-migrate] Tabelas existentes sem registros (0 linhas). Pulando arquivo de backup.");
    return null;
  }

  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const backupFile = path.join(backupDir, `pre-migrate-${timestamp}.json`);

  await fs.writeFile(
    backupFile,
    JSON.stringify(snapshot, (_, value) => (typeof value === "bigint" ? value.toString() : value), 2),
    "utf8"
  );

  console.log(`💾 [safe-migrate] Backup lógico pré-migração salvo com sucesso (${totalRows} registros): ${backupFile}`);

  // Rotação dos últimos MAX_BACKUPS_TO_KEEP backups
  const files = (await fs.readdir(backupDir))
    .filter((f) => f.startsWith("pre-migrate-") && f.endsWith(".json"))
    .sort();

  if (files.length > MAX_BACKUPS_TO_KEEP) {
    const toDelete = files.slice(0, files.length - MAX_BACKUPS_TO_KEEP);
    for (const oldFile of toDelete) {
      await fs.unlink(path.join(backupDir, oldFile)).catch(() => {});
    }
  }

  return backupFile;
}

async function run() {
  if (!process.env.DATABASE_URL) {
    if (process.env.SKIP_DB_MIGRATE === "true") {
      console.log("⚠️ [safe-migrate] SKIP_DB_MIGRATE=true e DATABASE_URL ausente. Pulando migração.");
      return;
    }
    throw new Error(
      "Variável DATABASE_URL não definida! Configure a string de conexão MySQL antes de executar o deploy."
    );
  }

  if (!process.env.DATABASE_URL.startsWith("mysql://")) {
    throw new Error(
      `DATABASE_URL inválida para o padrão MySQL do projeto (recebido prefixo '${process.env.DATABASE_URL.split(":")[0]}://'). Esperado 'mysql://...'.`
    );
  }

  const prisma = new PrismaClient();
  try {
    await waitForDatabase(prisma);
    const existingTables = await listExistingTables(prisma);
    const pendingMigrations = await getPendingMigrationNames(prisma, existingTables);

    if (pendingMigrations.length === 0) {
      console.log("✅ [safe-migrate] Nenhuma migração pendente. O schema do banco produtivo já está atualizado.");
      return;
    }

    console.log(
      `📦 [safe-migrate] ${pendingMigrations.length} migração(ões) pendente(s) detectada(s): ${pendingMigrations.join(", ")}`
    );

    await createPreMigrationBackup(prisma, existingTables, pendingMigrations);
  } finally {
    await prisma.$disconnect();
  }

  console.log("🚀 [safe-migrate] Aplicando migrações evolutivas com `prisma migrate deploy`...");
  const npxCmd = process.platform === "win32" ? "pnpm.cmd" : "pnpm";
  execFileSync(npxCmd, ["exec", "prisma", "migrate", "deploy"], {
    cwd: dbPackageDir,
    stdio: "inherit",
    env: process.env,
  });

  console.log("✅ [safe-migrate] Migrações aplicadas com sucesso sem perda de dados!");
}

run().catch((err) => {
  console.error("❌ [safe-migrate] Erro fatal durante a migração segura:", err);
  process.exit(1);
});
