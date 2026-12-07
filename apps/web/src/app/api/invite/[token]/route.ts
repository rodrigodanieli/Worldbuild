import { NextResponse } from "next/server";
import { prisma, hashPassword } from "@worldbuild/database";
import { setSessionCookie } from "@/lib/auth";
import { normalizePlatformRole } from "@/lib/permissions";

interface RouteParams {
  params: Promise<{ token: string }>;
}

export async function GET(_request: Request, { params }: RouteParams) {
  const { token } = await params;

  const invite = await prisma.userInvite.findUnique({
    where: { token },
    include: {
      invitedBy: { select: { name: true, email: true } },
    },
  });

  if (!invite) {
    return NextResponse.json({ error: "Convite não encontrado ou inválido." }, { status: 404 });
  }

  if (invite.acceptedAt) {
    return NextResponse.json({ error: "Este convite já foi utilizado." }, { status: 410 });
  }

  if (invite.expiresAt.getTime() < Date.now()) {
    return NextResponse.json(
      { error: "Este convite expirou. Solicite um novo convite ao administrador." },
      { status: 410 }
    );
  }

  const config = await prisma.systemConfig.findUnique({ where: { id: "global" } });

  return NextResponse.json({
    invite: {
      email: invite.email,
      role: normalizePlatformRole(invite.role),
      invitedByName: invite.invitedBy?.name || "Administrador",
      expiresAt: invite.expiresAt.toISOString(),
      siteName: config?.siteName || "WorldBuild Hub",
    },
  });
}

export async function POST(request: Request, { params }: RouteParams) {
  const { token } = await params;

  try {
    const invite = await prisma.userInvite.findUnique({
      where: { token },
    });

    if (!invite || invite.acceptedAt || invite.expiresAt.getTime() < Date.now()) {
      return NextResponse.json(
        { error: "Convite inválido, expirado ou já finalizado." },
        { status: 400 }
      );
    }

    const body = await request.json();
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const password = typeof body.password === "string" ? body.password : "";

    if (name.length < 2) {
      return NextResponse.json(
        { error: "Informe seu nome (mínimo 2 caracteres)." },
        { status: 400 }
      );
    }

    if (password.length < 8) {
      return NextResponse.json(
        { error: "Defina uma senha com pelo menos 8 caracteres." },
        { status: 400 }
      );
    }

    const existingUser = await prisma.user.findUnique({
      where: { email: invite.email },
    });

    if (existingUser) {
      return NextResponse.json(
        { error: "Já existe uma conta ativa para este e-mail. Faça login diretamente." },
        { status: 409 }
      );
    }

    const role = normalizePlatformRole(invite.role);

    const createdUser = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email: invite.email,
          name,
          passwordHash: hashPassword(password),
          role,
          settings: {
            create: {
              settings: JSON.stringify({
                theme: "dark",
                showDmSecrets: role !== "guest",
                editorFontSize: "normal",
              }),
            },
          },
        },
      });

      await tx.userInvite.update({
        where: { id: invite.id },
        data: { acceptedAt: new Date() },
      });

      // Vincula todos os compartilhamentos já criados por e-mail (WorldShare e PageShare) ao novo ID
      await tx.worldShare.updateMany({
        where: { sharedWithEmail: invite.email },
        data: { sharedWithUserId: user.id },
      });

      await tx.pageShare.updateMany({
        where: { sharedWithEmail: invite.email },
        data: { sharedWithUserId: user.id },
      });

      return user;
    });

    await setSessionCookie(createdUser.id);

    return NextResponse.json(
      {
        success: true,
        user: {
          id: createdUser.id,
          name: createdUser.name,
          email: createdUser.email,
          role: createdUser.role,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Erro ao aceitar convite:", error);
    return NextResponse.json(
      { error: "Erro interno ao finalizar seu cadastro." },
      { status: 500 }
    );
  }
}
