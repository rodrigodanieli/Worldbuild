import { prisma } from "@worldbuild/database";

export interface SystemState {
  needsSetup: boolean;
  siteName: string;
  siteSubtitle: string | null;
  allowRegistration: boolean;
  defaultTheme: string;
  defaultLocale: string;
}

/**
 * Verifica de forma consistente se o primeiro deploy já passou pelo Setup Inicial.
 * - Se não houver NENHUM usuário no banco, a instância obrigatoriamente precisa de setup (`/setup`).
 * - Se já existirem usuários no banco (ex.: banco migrado) mas `SystemConfig` ainda não existir,
 *   marca `isSetupCompleted = true` automaticamente para nunca reabrir `/setup` em uma instância ativa.
 */
export async function getSystemSetupState(): Promise<SystemState> {
  const [userCount, config] = await Promise.all([
    prisma.user.count(),
    prisma.systemConfig.findUnique({ where: { id: "global" } }),
  ]);

  if (userCount === 0) {
    return {
      needsSetup: true,
      siteName: config?.siteName ?? "WorldBuild Hub",
      siteSubtitle: config?.siteSubtitle ?? null,
      allowRegistration: config?.allowRegistration ?? false,
      defaultTheme: config?.defaultTheme ?? "dark",
      defaultLocale: config?.defaultLocale ?? "pt-BR",
    };
  }

  // Já existem usuários no banco: o setup inicial NUNCA mais pode ser executado.
  if (!config || !config.isSetupCompleted) {
    const firstAdmin = await prisma.user.findFirst({
      orderBy: { createdAt: "asc" },
      select: { id: true },
    });

    const lockedConfig = await prisma.systemConfig.upsert({
      where: { id: "global" },
      create: {
        id: "global",
        siteName: config?.siteName ?? "WorldBuild Hub",
        siteSubtitle: config?.siteSubtitle ?? null,
        allowRegistration: config?.allowRegistration ?? false,
        defaultTheme: config?.defaultTheme ?? "dark",
        defaultLocale: config?.defaultLocale ?? "pt-BR",
        isSetupCompleted: true,
        setupCompletedAt: new Date(),
        setupCompletedById: firstAdmin?.id ?? null,
      },
      update: {
        isSetupCompleted: true,
        setupCompletedAt: config?.setupCompletedAt ?? new Date(),
        setupCompletedById: config?.setupCompletedById ?? firstAdmin?.id ?? null,
      },
    });

    return {
      needsSetup: false,
      siteName: lockedConfig.siteName,
      siteSubtitle: lockedConfig.siteSubtitle,
      allowRegistration: lockedConfig.allowRegistration,
      defaultTheme: lockedConfig.defaultTheme,
      defaultLocale: lockedConfig.defaultLocale,
    };
  }

  return {
    needsSetup: false,
    siteName: config.siteName,
    siteSubtitle: config.siteSubtitle,
    allowRegistration: config.allowRegistration,
    defaultTheme: config.defaultTheme,
    defaultLocale: config.defaultLocale,
  };
}
