import { NextResponse } from "next/server";
import fs from "node:fs/promises";
import path from "node:path";
import { prisma, verifyPassword } from "@worldbuild/database";
import { getCurrentUser } from "@/lib/auth";
import { isPlatformAdmin } from "@/lib/permissions";
import { getPrimaryUploadDir } from "@/lib/storage";

/**
 * POST /api/admin/reset-db
 * Exclusivo para Administradores:
 * 1. Exige confirmação explícita ("RESETAR BANCO") + senha atual do administrador logado.
 * 2. Salva automaticamente um snapshot JSON completo em BACKUP_DIR antes de apagar qualquer registro.
 * 3. Limpa todos os projetos, páginas, cards, boards, mapas, convites e usuários secundários (opcional),
 *    mantendo intactos a conta do administrador atual e as configurações globais/SMTP.
 */
export async function POST(request: Request) {
  const currentUser = await getCurrentUser();
  if (!currentUser || !isPlatformAdmin(currentUser)) {
    return NextResponse.json({ error: "Acesso restrito a administradores" }, { status: 403 });
  }

  try {
    const body = await request.json();
    const { confirmPhrase, adminPassword, removeOtherUsers } = body;

    if (confirmPhrase !== "RESETAR BANCO") {
      return NextResponse.json(
        { error: 'Digite exatamente a frase "RESETAR BANCO" para confirmar a operação.' },
        { status: 400 }
      );
    }

    const adminRecord = await prisma.user.findUnique({ where: { id: currentUser.id } });
    if (!adminRecord || !adminPassword || !verifyPassword(String(adminPassword), adminRecord.passwordHash)) {
      return NextResponse.json(
        { error: "Senha de administrador inválida. Operação cancelada." },
        { status: 401 }
      );
    }

    // 1. Cria backup completo de segurança antes do reset
    const backupDir = process.env.BACKUP_DIR?.trim()
      ? path.resolve(process.env.BACKUP_DIR.trim())
      : path.join(process.cwd(), "..", "..", "data", "backups");
    await fs.mkdir(backupDir, { recursive: true });

    const [allUsers, allWorlds, allPages, allCards, allBoards] = await Promise.all([
      prisma.user.findMany(),
      prisma.world.findMany(),
      prisma.page.findMany(),
      prisma.card.findMany(),
      prisma.board.findMany(),
    ]);

    const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
    const backupFile = path.join(backupDir, `pre-admin-reset-${timestamp}.json`);
    await fs.writeFile(
      backupFile,
      JSON.stringify(
        {
          reason: "admin-manual-reset",
          triggeredBy: currentUser.email,
          createdAt: new Date().toISOString(),
          users: allUsers,
          worlds: allWorlds,
          pages: allPages,
          cards: allCards,
          boards: allBoards,
        },
        null,
        2
      ),
      "utf8"
    );

    // 2. Executa limpeza transacional preservando o administrador atual e SystemConfig
    await prisma.$transaction(async (tx) => {
      await tx.world.deleteMany({});
      await tx.template.deleteMany({});
      await tx.userInvite.deleteMany({});
      if (removeOtherUsers) {
        await tx.user.deleteMany({
          where: { id: { not: currentUser.id } },
        });
      }
    });

    // 3. Limpa arquivos de mídia de projetos do diretório de uploads (preservando avatar do admin atual)
    const uploadDir = getPrimaryUploadDir();
    try {
      const adminAvatarFilename = adminRecord.avatarUrl?.startsWith("/uploads/")
        ? adminRecord.avatarUrl.replace("/uploads/", "")
        : null;
      const entries = await fs.readdir(uploadDir, { withFileTypes: true });
      for (const entry of entries) {
        if (entry.isFile() && entry.name !== adminAvatarFilename) {
          await fs.unlink(path.join(uploadDir, entry.name)).catch(() => {});
        }
      }
    } catch {
      // Diretório vazio ou inexistente
    }

    return NextResponse.json({
      success: true,
      backupSavedAt: path.basename(backupFile),
      message: "Banco de dados resetado com sucesso! Um backup completo foi salvo antes da limpeza.",
    });
  } catch (error) {
    console.error("Erro ao resetar banco de dados:", error);
    return NextResponse.json(
      { error: "Erro interno ao executar o reset do banco de dados" },
      { status: 500 }
    );
  }
}
