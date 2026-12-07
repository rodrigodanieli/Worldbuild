import { prisma, hashPassword, seedDemoWorldForOwner } from "./index";

/**
 * Seed seguro apenas para desenvolvimento local explícito (`pnpm db:seed`).
 * NUNCA executa deleteMany() e recusa rodar se já existirem usuários cadastrados,
 * protegendo bancos produtivos contra perda acidental de dados.
 */
async function main() {
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_PROD_DEMO_SEED !== "true") {
    console.log(
      "🛡️ Ambiente de produção detectado: seed automático ignorado. Utilize a página /setup no primeiro acesso."
    );
    return;
  }

  const existingUsers = await prisma.user.count();
  if (existingUsers > 0) {
    console.log(
      `🛡️ Banco MySQL já possui ${existingUsers} usuário(s). Seed ignorado para preservar os dados existentes.`
    );
    return;
  }

  console.log("🌱 Populando banco MySQL de desenvolvimento com conta de demonstração...");

  const mestre = await prisma.user.create({
    data: {
      email: "mestre@worldbuild.com",
      passwordHash: hashPassword("mestre123"),
      name: "Mestre dos Magos",
      role: "admin",
      settings: {
        create: {
          settings: JSON.stringify({
            theme: "dark",
            showDmSecrets: true,
            editorFontSize: "normal",
          }),
        },
      },
    },
  });

  await prisma.systemConfig.upsert({
    where: { id: "global" },
    create: {
      id: "global",
      siteName: "WorldBuild Hub (Dev)",
      allowRegistration: true,
      defaultTheme: "dark",
      isSetupCompleted: true,
      setupCompletedAt: new Date(),
      setupCompletedById: mestre.id,
    },
    update: {
      isSetupCompleted: true,
      setupCompletedAt: new Date(),
      setupCompletedById: mestre.id,
    },
  });

  await seedDemoWorldForOwner(prisma, {
    ownerId: mestre.id,
    ownerEmail: mestre.email,
  });

  console.log("✨ Seed de desenvolvimento concluído com sucesso no MySQL!");
}

main()
  .catch((e) => {
    console.error("Erro no seed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
