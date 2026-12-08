import { NextResponse } from "next/server";
import { prisma } from "@worldbuild/database";
import { getCurrentUser } from "@/lib/auth";
import { canCreateProjects, isPlatformAdmin } from "@/lib/permissions";
import { WORLD_TEMPLATE_PRESETS } from "@/lib/world-presets";

export async function GET() {
  const currentUser = await getCurrentUser();
  if (!currentUser) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  if (!canCreateProjects(currentUser)) {
    return NextResponse.json(
      { error: "Contas do tipo Convidado (Guest) possuem acesso apenas de visualização e não podem criar novos projetos." },
      { status: 403 }
    );
  }

  try {
    const projects = await prisma.world.findMany({
      where: isPlatformAdmin(currentUser)
        ? {}
        : {
            OR: [
              { ownerId: currentUser.id },
              {
                shares: {
                  some: {
                    OR: [
                      { sharedWithEmail: currentUser.email },
                      { sharedWithUserId: currentUser.id },
                    ],
                  },
                },
              },
            ],
          },
      include: {
        owner: { select: { id: true, name: true, email: true } },
        _count: {
          select: {
            pages: true,
            maps: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ projects });
  } catch (error) {
    console.error("Erro ao listar projetos:", error);
    return NextResponse.json({ error: "Erro ao consultar projetos" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const currentUser = await getCurrentUser();
  if (!currentUser) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  if (!canCreateProjects(currentUser)) {
    return NextResponse.json(
      { error: "Contas do tipo Convidado (Guest) possuem acesso apenas de visualização e não podem criar novos projetos." },
      { status: 403 }
    );
  }

  try {
    const { name, description, coverImage, presetId } = await request.json();

    if (!name || !name.trim()) {
      return NextResponse.json({ error: "O nome do mundo é obrigatório" }, { status: 400 });
    }

    const baseSlug = name
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, "")
      .replace(/\s+/g, "-") || "mundo";

    const slug = `${baseSlug}-${Date.now().toString().slice(-4)}`;
    const selectedPreset = presetId
      ? WORLD_TEMPLATE_PRESETS.find((p) => p.id === presetId)
      : undefined;

    const newProject = await prisma.$transaction(async (tx) => {
      const world = await tx.world.create({
        data: {
          ownerId: currentUser.id,
          name: name.trim(),
          slug,
          description: description?.trim() || null,
          coverImage:
            coverImage?.trim() ||
            "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=1200&q=80",
          whiteboardData: "{}",
          isPublic: false,
        },
      });

      if (selectedPreset) {
        for (const tagDef of selectedPreset.tags) {
          const createdTag = await tx.cardTag.create({
            data: {
              worldId: world.id,
              name: tagDef.name,
              color: tagDef.color,
              templateFields: JSON.stringify(tagDef.templates[0]?.fields || []),
            },
          });

          for (const tplDef of tagDef.templates) {
            await tx.cardTagTemplate.create({
              data: {
                tagId: createdTag.id,
                name: tplDef.name,
                fields: JSON.stringify(tplDef.fields),
              },
            });
          }
        }
      }

      return world;
    });

    return NextResponse.json({ project: newProject }, { status: 201 });
  } catch (error) {
    console.error("Erro ao criar projeto:", error);
    return NextResponse.json({ error: "Erro ao criar projeto" }, { status: 500 });
  }
}
