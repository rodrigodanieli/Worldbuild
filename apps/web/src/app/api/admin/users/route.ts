import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { prisma } from "@worldbuild/database";
import { getCurrentUser } from "@/lib/auth";
import { isPlatformAdmin, normalizePlatformRole } from "@/lib/permissions";
import { sendInvitationEmail } from "@/lib/mailer";
import { getAppBaseUrl } from "@/lib/url";

export interface InviteProjectScopeInput {
  worldId: string;
  shareRole?: "viewer" | "player" | "editor";
  allowedSections: string[];
  allowedPageIds?: string[] | null;
  allowedBoardIds?: string[] | null;
}

export async function GET(request: Request) {
  const currentUser = await getCurrentUser();
  if (!currentUser || !isPlatformAdmin(currentUser)) {
    return NextResponse.json({ error: "Acesso restrito a administradores" }, { status: 403 });
  }

  const [users, invites, worlds] = await Promise.all([
    prisma.user.findMany({
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        avatarUrl: true,
        createdAt: true,
        _count: {
          select: {
            worlds: true,
            sharedWorlds: true,
          },
        },
        sharedWorlds: {
          select: {
            id: true,
            worldId: true,
            role: true,
            permissionsJson: true,
          },
        },
      },
    }),
    prisma.userInvite.findMany({
      where: { acceptedAt: null },
      orderBy: { createdAt: "desc" },
      include: {
        invitedBy: { select: { name: true, email: true } },
      },
    }),
    prisma.world.findMany({
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        pages: {
          select: { id: true, title: true, isSecret: true },
          orderBy: { title: "asc" },
        },
        boards: {
          select: { id: true, name: true },
          orderBy: { name: "asc" },
        },
      },
    }),
  ]);

  const origin = getAppBaseUrl(request);

  return NextResponse.json({
    users: users.map((u) => ({
      ...u,
      role: normalizePlatformRole(u.role),
    })),
    invites: invites.map((inv) => ({
      ...inv,
      inviteUrl: `${origin}/invite/${inv.token}`,
    })),
    worlds,
  });
}

/**
 * POST /api/admin/users -> Cria um convite por e-mail (admin | default | guest),
 * registra os escopos de projetos compartilhados e dispara o e-mail via SMTP.
 */
export async function POST(request: Request) {
  const currentUser = await getCurrentUser();
  if (!currentUser || !isPlatformAdmin(currentUser)) {
    return NextResponse.json({ error: "Acesso restrito a administradores" }, { status: 403 });
  }

  try {
    const body = await request.json();
    const rawEmail = typeof body.email === "string" ? body.email.toLowerCase().trim() : "";
    const role = normalizePlatformRole(body.role);
    const projectScopes: InviteProjectScopeInput[] = Array.isArray(body.projectScopes)
      ? body.projectScopes
      : [];

    if (!rawEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
      return NextResponse.json(
        { error: "Informe um endereço de e-mail válido para enviar o convite." },
        { status: 400 }
      );
    }

    const existingUser = await prisma.user.findUnique({ where: { email: rawEmail } });
    if (existingUser) {
      return NextResponse.json(
        { error: "Já existe um usuário ativo cadastrado com este endereço de e-mail." },
        { status: 409 }
      );
    }

    // Remove convites pendentes antigos para o mesmo e-mail
    await prisma.userInvite.deleteMany({
      where: { email: rawEmail, acceptedAt: null },
    });

    const token = crypto.randomBytes(24).toString("hex");
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 dias

    const invite = await prisma.userInvite.create({
      data: {
        email: rawEmail,
        role,
        token,
        invitedById: currentUser.id,
        projectScopesJson: projectScopes.length > 0 ? JSON.stringify(projectScopes) : null,
        expiresAt,
      },
    });

    // Já cria/atualiza os compartilhamentos por e-mail nos projetos selecionados
    for (const scope of projectScopes) {
      if (!scope.worldId) continue;
      const effectiveShareRole =
        role === "guest" ? "viewer" : scope.shareRole || "editor";
      const permissionsJson = JSON.stringify({
        allowedSections:
          Array.isArray(scope.allowedSections) && scope.allowedSections.length > 0
            ? scope.allowedSections
            : ["wiki", "cards", "board", "maps", "timeline"],
        allowedPageIds:
          Array.isArray(scope.allowedPageIds) && scope.allowedPageIds.length > 0
            ? scope.allowedPageIds
            : null,
        allowedBoardIds:
          Array.isArray(scope.allowedBoardIds) && scope.allowedBoardIds.length > 0
            ? scope.allowedBoardIds
            : null,
      });

      await prisma.worldShare
        .upsert({
          where: {
            worldId_sharedWithEmail: {
              worldId: scope.worldId,
              sharedWithEmail: rawEmail,
            },
          },
          create: {
            worldId: scope.worldId,
            sharedWithEmail: rawEmail,
            role: effectiveShareRole,
            permissionsJson,
          },
          update: {
            role: effectiveShareRole,
            permissionsJson,
          },
        })
        .catch(() => {});
    }

    const origin = getAppBaseUrl(request);
    const inviteUrl = `${origin}/invite/${token}`;

    const mailResult = await sendInvitationEmail({
      toEmail: rawEmail,
      role,
      invitedByName: currentUser.name,
      inviteUrl,
    });

    return NextResponse.json(
      {
        success: true,
        invite: {
          ...invite,
          inviteUrl,
        },
        emailSent: mailResult.sent,
        emailWarning: mailResult.error || null,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Erro ao criar convite de usuário:", error);
    return NextResponse.json({ error: "Erro ao processar convite" }, { status: 500 });
  }
}

/**
 * PUT /api/admin/users -> Admin edita papel (admin|default|guest), e-mail, nome ou escopos de projetos de um usuário
 */
export async function PUT(request: Request) {
  const currentUser = await getCurrentUser();
  if (!currentUser || !isPlatformAdmin(currentUser)) {
    return NextResponse.json({ error: "Acesso restrito a administradores" }, { status: 403 });
  }

  try {
    const body = await request.json();
    const { userId, name, email, role, projectScopes } = body;

    if (!userId) {
      return NextResponse.json({ error: "userId é obrigatório" }, { status: 400 });
    }

    const target = await prisma.user.findUnique({ where: { id: userId } });
    if (!target) {
      return NextResponse.json({ error: "Usuário não encontrado" }, { status: 404 });
    }

    const nextRole = role ? normalizePlatformRole(role) : normalizePlatformRole(target.role);

    // Impede remover o último administrador da plataforma
    if (normalizePlatformRole(target.role) === "admin" && nextRole !== "admin") {
      const adminCount = await prisma.user.count({ where: { role: "admin" } });
      if (adminCount <= 1) {
        return NextResponse.json(
          { error: "Não é possível rebaixar o único administrador ativo da plataforma." },
          { status: 400 }
        );
      }
    }

    let nextEmail = target.email;
    if (typeof email === "string" && email.trim()) {
      const normalized = email.toLowerCase().trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
        return NextResponse.json({ error: "Formato de e-mail inválido." }, { status: 400 });
      }
      if (normalized !== target.email) {
        const conflict = await prisma.user.findUnique({ where: { email: normalized } });
        if (conflict) {
          return NextResponse.json(
            { error: "Este endereço de e-mail já está em uso por outra conta." },
            { status: 409 }
          );
        }
        nextEmail = normalized;
      }
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data: {
        role: nextRole,
        email: nextEmail,
        ...(typeof name === "string" && name.trim() ? { name: name.trim() } : {}),
      },
    });

    if (nextEmail !== target.email) {
      await prisma.worldShare.updateMany({
        where: { sharedWithUserId: userId },
        data: { sharedWithEmail: nextEmail },
      });
    }

    // Se escopos granulares de projetos foram enviados para o usuário, sincroniza WorldShare
    if (Array.isArray(projectScopes)) {
      const scopes = projectScopes as InviteProjectScopeInput[];
      const keepWorldIds = scopes.map((s) => s.worldId).filter(Boolean);

      await prisma.worldShare.deleteMany({
        where: {
          OR: [{ sharedWithUserId: userId }, { sharedWithEmail: updated.email }],
          ...(keepWorldIds.length > 0 ? { worldId: { notIn: keepWorldIds } } : {}),
        },
      });

      for (const scope of scopes) {
        if (!scope.worldId) continue;
        const effectiveShareRole =
          nextRole === "guest" ? "viewer" : scope.shareRole || "editor";
        const permissionsJson = JSON.stringify({
          allowedSections:
            Array.isArray(scope.allowedSections) && scope.allowedSections.length > 0
              ? scope.allowedSections
              : ["wiki", "cards", "board", "maps", "timeline"],
          allowedPageIds:
            Array.isArray(scope.allowedPageIds) && scope.allowedPageIds.length > 0
              ? scope.allowedPageIds
              : null,
          allowedBoardIds:
            Array.isArray(scope.allowedBoardIds) && scope.allowedBoardIds.length > 0
              ? scope.allowedBoardIds
              : null,
        });

        await prisma.worldShare.upsert({
          where: {
            worldId_sharedWithEmail: {
              worldId: scope.worldId,
              sharedWithEmail: updated.email,
            },
          },
          create: {
            worldId: scope.worldId,
            sharedWithEmail: updated.email,
            sharedWithUserId: updated.id,
            role: effectiveShareRole,
            permissionsJson,
          },
          update: {
            sharedWithUserId: updated.id,
            role: effectiveShareRole,
            permissionsJson,
          },
        });
      }
    }

    return NextResponse.json({
      success: true,
      user: {
        id: updated.id,
        name: updated.name,
        email: updated.email,
        role: normalizePlatformRole(updated.role),
      },
    });
  } catch (error) {
    console.error("Erro ao atualizar usuário pelo admin:", error);
    return NextResponse.json({ error: "Erro ao atualizar usuário" }, { status: 500 });
  }
}

/**
 * DELETE /api/admin/users?userId=... ou ?inviteId=...
 */
export async function DELETE(request: Request) {
  const currentUser = await getCurrentUser();
  if (!currentUser || !isPlatformAdmin(currentUser)) {
    return NextResponse.json({ error: "Acesso restrito a administradores" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const userId = searchParams.get("userId");
  const inviteId = searchParams.get("inviteId");

  try {
    if (inviteId) {
      await prisma.userInvite.delete({ where: { id: inviteId } });
      return NextResponse.json({ success: true });
    }

    if (userId) {
      if (userId === currentUser.id) {
        return NextResponse.json(
          { error: "Você não pode excluir a sua própria conta de administrador logada." },
          { status: 400 }
        );
      }
      await prisma.user.delete({ where: { id: userId } });
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: "Informe userId ou inviteId" }, { status: 400 });
  } catch (error) {
    console.error("Erro ao excluir usuário/convite:", error);
    return NextResponse.json({ error: "Erro ao remover registro" }, { status: 500 });
  }
}
