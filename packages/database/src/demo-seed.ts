import { PrismaClient } from "@prisma/client";

export interface SeedDemoOptions {
  ownerId: string;
  ownerEmail: string;
}

/**
 * Cria uma campanha de demonstração ("Reino de Eldoria") vinculada ao administrador criado no Setup Inicial
 * ou ao usuário mestre de desenvolvimento, de forma 100% idempotente e sem apagar dados existentes.
 */
export async function seedDemoWorldForOwner(
  prisma: PrismaClient,
  { ownerId }: SeedDemoOptions
) {
  const existingWorld = await prisma.world.findUnique({
    where: { slug: "reino-de-eldoria" },
  });

  if (existingWorld) {
    return existingWorld;
  }

  const world = await prisma.world.create({
    data: {
      ownerId,
      name: "Reino de Eldoria",
      slug: "reino-de-eldoria",
      description:
        "Um vasto império de fantasia medieval governado pelo Conselho das Quatro Coroas.",
      coverImage:
        "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=1200&q=80",
      whiteboardData: "{}",
      isPublic: false,
    },
  });

  const templateDnd = await prisma.template.create({
    data: {
      worldId: world.id,
      name: "Personagem de D&D 5ª Edição",
      description: "Ficha viva compatível com D&D 5e e sincronizada com a campanha.",
      category: "dnd-character-5e",
      icon: "user-check",
      defaultTags: JSON.stringify(["personagem", "dnd-5e"]),
      schemaFields: JSON.stringify([
        { id: "dnd_name", name: "Nome", type: "text", required: true },
        { id: "dnd_class", name: "Classe", type: "page-relation", required: true },
        { id: "dnd_level", name: "Nível", type: "number", required: true, defaultValue: 1 },
        { id: "dnd_attributes", name: "Atributos", type: "dnd-attributes", required: true },
      ]),
      defaultContent: "## História e Personalidade\n\nDescreva a trajetória do herói.",
    },
  });

  const templateLocation = await prisma.template.create({
    data: {
      worldId: world.id,
      name: "Lugar / Região / Cidade",
      description: "Template para assentamentos, reinos e masmorras.",
      category: "location",
      icon: "compass",
      defaultTags: JSON.stringify(["lugar"]),
      schemaFields: JSON.stringify([
        { id: "loc_type", name: "Tipo", type: "select", options: ["Cidade", "Masmorra", "Reino"] },
      ]),
      defaultContent: "## Visão Geral\n\nDescreva a atmosfera e governo deste local.",
    },
  });

  const pageValefundo = await prisma.page.create({
    data: {
      worldId: world.id,
      ownerId,
      title: "Capital Valefundo",
      slug: "capital-valefundo",
      templateId: templateLocation.id,
      tags: JSON.stringify(["capital", "cidade", "comercio"]),
      properties: "{}",
      contentMarkdown:
        "# Capital Valefundo\n\nGrande cidadela protegida por muralhas de pedra ancestral e pelas grandes forjas anãs.",
      contentJson: "{}",
      isSecret: false,
    },
  });

  const pageTumba = await prisma.page.create({
    data: {
      worldId: world.id,
      ownerId,
      title: "Masmorras da Tumba Esquecida",
      slug: "tumba-esquecida",
      parentId: pageValefundo.id,
      tags: JSON.stringify(["masmorra", "segredo-dm", "mortos-vivos"]),
      properties: "{}",
      contentMarkdown:
        ":::secret\nEntrada secreta sob a taverna principal conectando ao Culto do Vazio.\n:::",
      contentJson: "{}",
      isSecret: true,
    },
  });

  const pageKaelen = await prisma.page.create({
    data: {
      worldId: world.id,
      ownerId,
      title: "Kaelen Sombra-da-Noite",
      slug: "kaelen-sombra-da-noite",
      templateId: templateDnd.id,
      tags: JSON.stringify(["personagem", "jogador", "dnd-5e"]),
      properties: "{}",
      contentMarkdown:
        "# Kaelen Sombra-da-Noite\n\nGuerreiro Mestre de Batalha treinado nos quartéis reais de Valefundo.",
      contentJson: "{}",
      isSecret: false,
    },
  });

  await prisma.dndCharacterSheet.create({
    data: {
      pageId: pageKaelen.id,
      characterName: "Kaelen Sombra-da-Noite",
      level: 3,
      hpMax: 28,
      hpCurrent: 24,
      attributes: JSON.stringify({
        for: 16,
        des: 14,
        con: 15,
        int: 10,
        sab: 12,
        car: 8,
      }),
      spellSlots: JSON.stringify({}),
      inventory: JSON.stringify(["Espada Longa de Mithral", "Escudo dos Guardiões"]),
    },
  });

  await prisma.pageRelation.create({
    data: {
      worldId: world.id,
      sourcePageId: pageTumba.id,
      targetPageId: pageValefundo.id,
      relationType: "parent-child",
      label: "Sob o solo de",
    },
  });

  const worldMap = await prisma.worldMap.create({
    data: {
      worldId: world.id,
      title: "Continente de Eldoria",
      category: "world",
      width: 2400,
      height: 1600,
      backgroundSvgTheme: "world",
    },
  });

  await prisma.mapPin.createMany({
    data: [
      {
        mapId: worldMap.id,
        x: 950,
        y: 820,
        title: "Capital Valefundo",
        category: "capital",
        color: "#38bdf8",
        pageId: pageValefundo.id,
        tags: JSON.stringify(["capital", "cidade"]),
        isSecret: false,
      },
      {
        mapId: worldMap.id,
        x: 1200,
        y: 1100,
        title: "Masmorras da Tumba Esquecida",
        category: "dungeon",
        color: "#f43f5e",
        pageId: pageTumba.id,
        tags: JSON.stringify(["masmorra", "segredo-dm"]),
        isSecret: true,
      },
    ],
  });

  const npcTag = await prisma.cardTag.create({
    data: {
      worldId: world.id,
      name: "Personagem / NPC",
      color: "#f59e0b",
      templateFields: "[]",
    },
  });

  await prisma.card.create({
    data: {
      worldId: world.id,
      ownerId,
      title: "Lorde Comandante Aldric",
      slug: "lorde-comandante-aldric",
      category: "Personagem / NPC",
      tagId: npcTag.id,
      tags: JSON.stringify(["npc", "realeza"]),
      properties: "{}",
      customFields: "[]",
      contentMarkdown:
        "# Lorde Comandante Aldric\n\nGuardião das Muralhas de Valefundo e membro do Conselho das Quatro Coroas.",
      contentJson: "{}",
      isSecret: false,
    },
  });

  await prisma.board.create({
    data: {
      worldId: world.id,
      name: "Quadro Principal",
      description: "Quadro inicial de cartões e relacionamentos de Eldoria",
      data: '{"nodes":[],"edges":[]}',
    },
  });

  return world;
}
