import { NextResponse } from "next/server";
import { prisma, hashPassword, seedDemoWorldForOwner } from "@worldbuild/database";
import { getSystemSetupState } from "@/lib/setup";
import { setSessionCookie } from "@/lib/auth";
import { encryptSmtpPassword } from "@/lib/mailer";

export async function GET() {
  try {
    const state = await getSystemSetupState();
    return NextResponse.json({
      needsSetup: state.needsSetup,
      siteName: state.siteName,
      siteSubtitle: state.siteSubtitle,
      allowRegistration: state.allowRegistration,
    });
  } catch (error) {
    console.error("Erro ao verificar status do setup inicial:", error);
    return NextResponse.json(
      { error: "Erro ao consultar estado de inicialização do banco de dados" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const currentState = await getSystemSetupState();
    if (!currentState.needsSetup) {
      return NextResponse.json(
        {
          error:
            "O setup inicial já foi concluído anteriormente. Esta rota está permanentemente bloqueada.",
        },
        { status: 403 }
      );
    }

    const body = await request.json();
    const {
      adminName,
      adminEmail,
      adminPassword,
      siteName,
      siteSubtitle,
      allowRegistration,
      defaultTheme,
      starterMode, // "empty" | "custom" | "demo"
      firstWorldName,
      firstWorldDescription,
      smtpHost,
      smtpPort,
      smtpSecure,
      smtpUser,
      smtpPassword,
      smtpFromEmail,
      smtpFromName,
    } = body;

    if (!adminName || typeof adminName !== "string" || adminName.trim().length < 2) {
      return NextResponse.json(
        { error: "Informe o nome do administrador (mínimo 2 caracteres)." },
        { status: 400 }
      );
    }

    const normalizedEmail =
      typeof adminEmail === "string" ? adminEmail.toLowerCase().trim() : "";
    if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      return NextResponse.json(
        { error: "Informe um endereço de e-mail válido para o administrador." },
        { status: 400 }
      );
    }

    if (!adminPassword || typeof adminPassword !== "string" || adminPassword.length < 8) {
      return NextResponse.json(
        { error: "A senha do administrador deve ter pelo menos 8 caracteres." },
        { status: 400 }
      );
    }

    const cleanSiteName =
      typeof siteName === "string" && siteName.trim()
        ? siteName.trim()
        : "WorldBuild Hub";
    const cleanSubtitle =
      typeof siteSubtitle === "string" && siteSubtitle.trim()
        ? siteSubtitle.trim()
        : null;
    const theme = defaultTheme === "light" ? "light" : "dark";

    const cleanSmtpHost =
      typeof smtpHost === "string" && smtpHost.trim() ? smtpHost.trim() : null;
    const cleanSmtpPort = Number(smtpPort) || 587;
    const cleanSmtpSecure = Boolean(smtpSecure);
    const cleanSmtpUser =
      typeof smtpUser === "string" && smtpUser.trim() ? smtpUser.trim() : null;
    const cleanSmtpPassEnc =
      typeof smtpPassword === "string" && smtpPassword.trim()
        ? encryptSmtpPassword(smtpPassword)
        : null;
    const cleanSmtpFromEmail =
      typeof smtpFromEmail === "string" && smtpFromEmail.trim()
        ? smtpFromEmail.trim()
        : cleanSmtpUser;
    const cleanSmtpFromName =
      typeof smtpFromName === "string" && smtpFromName.trim()
        ? smtpFromName.trim()
        : cleanSiteName;

    // Transação serializada: garante que mesmo em requisições concorrentes,
    // apenas o primeiro setup crie o administrador e tranque o sistema.
    const result = await prisma.$transaction(async (tx) => {
      const existingUsers = await tx.user.count();
      const existingConfig = await tx.systemConfig.findUnique({ where: { id: "global" } });

      if (existingUsers > 0 || existingConfig?.isSetupCompleted) {
        throw new Error("SETUP_ALREADY_LOCKED");
      }

      const adminUser = await tx.user.create({
        data: {
          name: adminName.trim(),
          email: normalizedEmail,
          passwordHash: hashPassword(adminPassword),
          role: "admin",
          settings: {
            create: {
              settings: JSON.stringify({
                theme,
                showDmSecrets: true,
                editorFontSize: "normal",
              }),
            },
          },
        },
      });

      const systemConfig = await tx.systemConfig.upsert({
        where: { id: "global" },
        create: {
          id: "global",
          siteName: cleanSiteName,
          siteSubtitle: cleanSubtitle,
          allowRegistration: Boolean(allowRegistration),
          defaultTheme: theme,
          defaultLocale: "pt-BR",
          isSetupCompleted: true,
          setupCompletedAt: new Date(),
          setupCompletedById: adminUser.id,
          smtpHost: cleanSmtpHost,
          smtpPort: cleanSmtpPort,
          smtpSecure: cleanSmtpSecure,
          smtpUser: cleanSmtpUser,
          smtpPasswordEnc: cleanSmtpPassEnc,
          smtpFromEmail: cleanSmtpFromEmail,
          smtpFromName: cleanSmtpFromName,
        },
        update: {
          siteName: cleanSiteName,
          siteSubtitle: cleanSubtitle,
          allowRegistration: Boolean(allowRegistration),
          defaultTheme: theme,
          isSetupCompleted: true,
          setupCompletedAt: new Date(),
          setupCompletedById: adminUser.id,
          smtpHost: cleanSmtpHost,
          smtpPort: cleanSmtpPort,
          smtpSecure: cleanSmtpSecure,
          smtpUser: cleanSmtpUser,
          smtpPasswordEnc: cleanSmtpPassEnc,
          smtpFromEmail: cleanSmtpFromEmail,
          smtpFromName: cleanSmtpFromName,
        },
      });

      let createdWorldId: string | null = null;

      if (starterMode === "custom" && typeof firstWorldName === "string" && firstWorldName.trim()) {
        const cleanWorldName = firstWorldName.trim();
        const slugBase =
          cleanWorldName
            .toLowerCase()
            .replace(/[^\w\s-]/g, "")
            .replace(/\s+/g, "-") || "mundo-principal";

        const world = await tx.world.create({
          data: {
            ownerId: adminUser.id,
            name: cleanWorldName,
            slug: `${slugBase}-${Date.now().toString().slice(-4)}`,
            description:
              typeof firstWorldDescription === "string" && firstWorldDescription.trim()
                ? firstWorldDescription.trim()
                : null,
            coverImage:
              "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=1200&q=80",
            whiteboardData: "{}",
            isPublic: false,
          },
        });
        createdWorldId = world.id;
      }

      return { adminUser, systemConfig, createdWorldId };
    });

    // Caso o administrador tenha optado por carregar a campanha de demonstração para explorar a ferramenta
    let demoWorldId: string | null = null;
    if (starterMode === "demo") {
      const demoWorld = await seedDemoWorldForOwner(prisma, {
        ownerId: result.adminUser.id,
        ownerEmail: result.adminUser.email,
      });
      demoWorldId = demoWorld.id;
    }

    await setSessionCookie(result.adminUser.id);

    return NextResponse.json(
      {
        success: true,
        user: {
          id: result.adminUser.id,
          name: result.adminUser.name,
          email: result.adminUser.email,
          role: result.adminUser.role,
        },
        redirectTo:
          result.createdWorldId || demoWorldId
            ? `/project/${result.createdWorldId || demoWorldId}/wiki`
            : "/",
      },
      { status: 201 }
    );
  } catch (error: any) {
    if (error?.message === "SETUP_ALREADY_LOCKED") {
      return NextResponse.json(
        { error: "O setup inicial já foi finalizado." },
        { status: 403 }
      );
    }
    console.error("Erro ao concluir Setup Inicial:", error);
    return NextResponse.json(
      { error: "Erro interno ao finalizar a configuração inicial do servidor." },
      { status: 500 }
    );
  }
}
