import { NextResponse } from "next/server";
import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { prisma } from "@worldbuild/database";
import { getCurrentUser } from "@/lib/auth";
import { isPlatformAdmin, formatBytes, normalizePlatformRole } from "@/lib/permissions";
import { getPrimaryUploadDir } from "@/lib/storage";

async function getDirectoryStats(dirPath: string): Promise<{ bytes: number; fileCount: number }> {
  let bytes = 0;
  let fileCount = 0;
  try {
    const entries = await fs.readdir(dirPath, { withFileTypes: true });
    for (const entry of entries) {
      const full = path.join(dirPath, entry.name);
      if (entry.isDirectory()) {
        const sub = await getDirectoryStats(full);
        bytes += sub.bytes;
        fileCount += sub.fileCount;
      } else if (entry.isFile()) {
        const st = await fs.stat(full);
        bytes += st.size;
        fileCount += 1;
      }
    }
  } catch {
    // Diretório ainda não criado
  }
  return { bytes, fileCount };
}

export async function GET() {
  const currentUser = await getCurrentUser();
  if (!currentUser || !isPlatformAdmin(currentUser)) {
    return NextResponse.json({ error: "Acesso restrito a administradores" }, { status: 403 });
  }

  try {
    const uploadDir = getPrimaryUploadDir();
    const backupDir = process.env.BACKUP_DIR?.trim()
      ? path.resolve(process.env.BACKUP_DIR.trim())
      : path.join(process.cwd(), "..", "..", "data", "backups");

    const [uploadStats, backupStats, users, counts, dbTableRows] = await Promise.all([
      getDirectoryStats(uploadDir),
      getDirectoryStats(backupDir),
      prisma.user.findMany({ select: { role: true } }),
      Promise.all([
        prisma.world.count(),
        prisma.page.count(),
        prisma.card.count(),
        prisma.board.count(),
        prisma.worldMap.count(),
        prisma.projectMedia.count(),
        prisma.userInvite.count({ where: { acceptedAt: null } }),
      ]),
      prisma.$queryRawUnsafe<
        Array<{
          tableName: string;
          dataBytes: bigint | number;
          indexBytes: bigint | number;
          tableRows: bigint | number;
        }>
      >(
        `SELECT 
          table_name AS tableName,
          COALESCE(data_length, 0) AS dataBytes,
          COALESCE(index_length, 0) AS indexBytes,
          COALESCE(table_rows, 0) AS tableRows
         FROM information_schema.tables
         WHERE table_schema = DATABASE() AND table_type = 'BASE TABLE'
         ORDER BY (COALESCE(data_length, 0) + COALESCE(index_length, 0)) DESC`
      ),
    ]);

    let dbTotalBytes = 0;
    const dbTables = (dbTableRows || []).map((row) => {
      const dataB = Number(row.dataBytes || 0);
      const indexB = Number(row.indexBytes || 0);
      const totalB = dataB + indexB;
      dbTotalBytes += totalB;
      return {
        name: row.tableName,
        rows: Number(row.tableRows || 0),
        bytes: totalB,
        formatted: formatBytes(totalB),
      };
    });

    const roleBreakdown = { admin: 0, default: 0, guest: 0 };
    for (const u of users) {
      const r = normalizePlatformRole(u.role);
      roleBreakdown[r] += 1;
    }

    const [
      worldsCount,
      pagesCount,
      cardsCount,
      boardsCount,
      mapsCount,
      mediaRecordsCount,
      pendingInvitesCount,
    ] = counts;

    const totalCombinedBytes = uploadStats.bytes + backupStats.bytes + dbTotalBytes;
    const memUsage = process.memoryUsage();

    return NextResponse.json({
      storage: {
        totalBytes: totalCombinedBytes,
        formattedTotal: formatBytes(totalCombinedBytes),
        uploads: {
          path: uploadDir,
          bytes: uploadStats.bytes,
          formatted: formatBytes(uploadStats.bytes),
          fileCount: uploadStats.fileCount,
        },
        backups: {
          path: backupDir,
          bytes: backupStats.bytes,
          formatted: formatBytes(backupStats.bytes),
          fileCount: backupStats.fileCount,
        },
        database: {
          bytes: dbTotalBytes,
          formatted: formatBytes(dbTotalBytes),
          tables: dbTables,
        },
      },
      users: {
        total: users.length,
        admins: roleBreakdown.admin,
        defaults: roleBreakdown.default,
        guests: roleBreakdown.guest,
        pendingInvites: pendingInvitesCount,
      },
      entities: {
        projects: worldsCount,
        wikiPages: pagesCount,
        cards: cardsCount,
        boards: boardsCount,
        maps: mapsCount,
        mediaRecords: mediaRecordsCount,
      },
      runtime: {
        nodeVersion: process.version,
        platform: `${os.type()} ${os.arch()}`,
        uptimeSeconds: Math.floor(process.uptime()),
        rssBytes: memUsage.rss,
        formattedRss: formatBytes(memUsage.rss),
        heapUsedBytes: memUsage.heapUsed,
        formattedHeap: formatBytes(memUsage.heapUsed),
      },
    });
  } catch (error) {
    console.error("Erro ao calcular métricas de uso do servidor:", error);
    return NextResponse.json(
      { error: "Erro ao consultar métricas do servidor e banco de dados" },
      { status: 500 }
    );
  }
}
