import { NextResponse } from "next/server";
import { prisma } from "@worldbuild/database";
import { getCurrentUser } from "@/lib/auth";
import { isPlatformAdmin } from "@/lib/permissions";
import { encryptSmtpPassword, testSmtpConnection } from "@/lib/mailer";

export async function GET() {
  const user = await getCurrentUser();
  if (!user || !isPlatformAdmin(user)) {
    return NextResponse.json({ error: "Acesso restrito a administradores" }, { status: 403 });
  }

  const config = await prisma.systemConfig.findUnique({ where: { id: "global" } });

  return NextResponse.json({
    config: {
      siteName: config?.siteName ?? "WorldBuild Hub",
      siteSubtitle: config?.siteSubtitle ?? "",
      allowRegistration: config?.allowRegistration ?? false,
      smtpHost: config?.smtpHost ?? "",
      smtpPort: config?.smtpPort ?? 587,
      smtpSecure: config?.smtpSecure ?? false,
      smtpUser: config?.smtpUser ?? "",
      hasSmtpPassword: Boolean(config?.smtpPasswordEnc),
      smtpFromEmail: config?.smtpFromEmail ?? "",
      smtpFromName: config?.smtpFromName ?? "",
    },
  });
}

export async function PUT(request: Request) {
  const user = await getCurrentUser();
  if (!user || !isPlatformAdmin(user)) {
    return NextResponse.json({ error: "Acesso restrito a administradores" }, { status: 403 });
  }

  try {
    const body = await request.json();
    const {
      siteName,
      siteSubtitle,
      allowRegistration,
      smtpHost,
      smtpPort,
      smtpSecure,
      smtpUser,
      smtpPassword,
      clearSmtpPassword,
      smtpFromEmail,
      smtpFromName,
    } = body;

    const existing = await prisma.systemConfig.findUnique({ where: { id: "global" } });

    let nextPasswordEnc = existing?.smtpPasswordEnc ?? null;
    if (clearSmtpPassword) {
      nextPasswordEnc = null;
    } else if (typeof smtpPassword === "string" && smtpPassword.trim().length > 0) {
      nextPasswordEnc = encryptSmtpPassword(smtpPassword);
    }

    const parsedPort = Number(smtpPort) || 587;

    const updated = await prisma.systemConfig.upsert({
      where: { id: "global" },
      create: {
        id: "global",
        siteName: typeof siteName === "string" && siteName.trim() ? siteName.trim() : "WorldBuild Hub",
        siteSubtitle: typeof siteSubtitle === "string" && siteSubtitle.trim() ? siteSubtitle.trim() : null,
        allowRegistration: Boolean(allowRegistration),
        isSetupCompleted: true,
        smtpHost: typeof smtpHost === "string" && smtpHost.trim() ? smtpHost.trim() : null,
        smtpPort: parsedPort,
        smtpSecure: Boolean(smtpSecure),
        smtpUser: typeof smtpUser === "string" && smtpUser.trim() ? smtpUser.trim() : null,
        smtpPasswordEnc: nextPasswordEnc,
        smtpFromEmail:
          typeof smtpFromEmail === "string" && smtpFromEmail.trim() ? smtpFromEmail.trim() : null,
        smtpFromName:
          typeof smtpFromName === "string" && smtpFromName.trim() ? smtpFromName.trim() : null,
      },
      update: {
        ...(siteName !== undefined && {
          siteName: typeof siteName === "string" && siteName.trim() ? siteName.trim() : "WorldBuild Hub",
        }),
        ...(siteSubtitle !== undefined && {
          siteSubtitle:
            typeof siteSubtitle === "string" && siteSubtitle.trim() ? siteSubtitle.trim() : null,
        }),
        ...(allowRegistration !== undefined && { allowRegistration: Boolean(allowRegistration) }),
        ...(smtpHost !== undefined && {
          smtpHost: typeof smtpHost === "string" && smtpHost.trim() ? smtpHost.trim() : null,
        }),
        ...(smtpPort !== undefined && { smtpPort: parsedPort }),
        ...(smtpSecure !== undefined && { smtpSecure: Boolean(smtpSecure) }),
        ...(smtpUser !== undefined && {
          smtpUser: typeof smtpUser === "string" && smtpUser.trim() ? smtpUser.trim() : null,
        }),
        smtpPasswordEnc: nextPasswordEnc,
        ...(smtpFromEmail !== undefined && {
          smtpFromEmail:
            typeof smtpFromEmail === "string" && smtpFromEmail.trim() ? smtpFromEmail.trim() : null,
        }),
        ...(smtpFromName !== undefined && {
          smtpFromName:
            typeof smtpFromName === "string" && smtpFromName.trim() ? smtpFromName.trim() : null,
        }),
      },
    });

    return NextResponse.json({
      success: true,
      hasSmtpPassword: Boolean(updated.smtpPasswordEnc),
    });
  } catch (error) {
    console.error("Erro ao salvar configurações SMTP/plataforma:", error);
    return NextResponse.json({ error: "Erro ao salvar configurações" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user || !isPlatformAdmin(user)) {
    return NextResponse.json({ error: "Acesso restrito a administradores" }, { status: 403 });
  }

  try {
    const body = await request.json();
    await testSmtpConnection({
      smtpHost: body.smtpHost,
      smtpPort: Number(body.smtpPort) || 587,
      smtpSecure: Boolean(body.smtpSecure),
      smtpUser: body.smtpUser,
      smtpPassword: body.smtpPassword,
      useSavedPassword: !body.smtpPassword,
    });

    return NextResponse.json({
      success: true,
      message: "Conexão e autenticação SMTP validadas com sucesso!",
    });
  } catch (error: any) {
    return NextResponse.json(
      {
        error:
          error?.message || "Não foi possível conectar ao servidor SMTP com os dados informados.",
      },
      { status: 400 }
    );
  }
}
