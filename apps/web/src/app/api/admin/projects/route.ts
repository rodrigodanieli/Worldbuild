import { NextResponse } from "next/server";
import { prisma } from "@worldbuild/database";
import { getCurrentUser } from "@/lib/auth";
import { isPlatformAdmin, formatBytes } from "@/lib/permissions";
import { removeUploadedFileFromDisk } from "@/lib/storage";

export async function GET() {
  const currentUser = await getCurrentUser();
  if (!currentUser || !isPlatformAdmin(currentUser)) {
    return NextResponse.json({ error: "Acesso restrito a administradores" }, { status: 403 });
  }

  try {
    const worlds = await prisma.world.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        owner: { select: { id: true, name: true, email: true, role: true } },
        media: { select: { sizeBytes: true, filename: true } },
        pages: {
          select: {
            contentMarkdown: true,
            contentJson: true,
            properties: true,
            assets: { select: { sizeBytes: true, filename: true } },
          },
        },
        cards: {
          select: {
            contentMarkdown: true,
            contentJson: true,
            properties: true,
            customFields: true,
            assets: { select: { sizeBytes: true, filename: true } },
          },
        },
        boards: {
          select: { data: true },
        },
        _count: {
          select: {
            pages: true,
            cards: true,
            maps: true,
            boards: true,
            shares: true,
            media: true,
          },
        },
      },
    });

    const projects = worlds.map((w) => {
      // Calcula bytes únicos de arquivos de mídia do projeto (evitando dupla contagem entre ProjectMedia e PageAsset/CardAsset)
      const seenFiles = new Map<string, number>();
      for (const m of w.media) {
        seenFiles.set(m.filename, Math.max(seenFiles.get(m.filename) || 0, m.sizeBytes || 0));
      }
      for (const p of w.pages) {
        for (const a of p.assets) {
          seenFiles.set(a.filename, Math.max(seenFiles.get(a.filename) || 0, a.sizeBytes || 0));
        }
      }
      for (const c of w.cards) {
        for (const a of c.assets) {
          seenFiles.set(a.filename, Math.max(seenFiles.get(a.filename) || 0, a.sizeBytes || 0));
        }
      }

      let mediaBytes = 0;
      for (const sz of seenFiles.values()) mediaBytes += sz;

      // Calcula bytes aproximados de banco de dados (textos Markdown, JSONs do TipTap, Boards e metadados)
      let dbContentBytes = Buffer.byteLength(w.whiteboardData || "", "utf8") +
        Buffer.byteLength(w.name || "", "utf8") +
        Buffer.byteLength(w.description || "", "utf8");

      for (const p of w.pages) {
        dbContentBytes +=
          Buffer.byteLength(p.contentMarkdown || "", "utf8") +
          Buffer.byteLength(p.contentJson || "", "utf8") +
          Buffer.byteLength(p.properties || "", "utf8");
      }
      for (const c of w.cards) {
        dbContentBytes +=
          Buffer.byteLength(c.contentMarkdown || "", "utf8") +
          Buffer.byteLength(c.contentJson || "", "utf8") +
          Buffer.byteLength(c.properties || "", "utf8") +
          Buffer.byteLength(c.customFields || "", "utf8");
      }
      for (const b of w.boards) {
        dbContentBytes += Buffer.byteLength(b.data || "", "utf8");
      }

      const totalBytes = mediaBytes + dbContentBytes;

      return {
        id: w.id,
        name: w.name,
        slug: w.slug,
        description: w.description,
        coverImage: w.coverImage,
        createdAt: w.createdAt.toISOString(),
        updatedAt: w.updatedAt.toISOString(),
        owner: w.owner,
        counts: w._count,
        storage: {
          mediaBytes,
          dbBytes: dbContentBytes,
          totalBytes,
          formattedTotal: formatBytes(totalBytes),
          formattedMedia: formatBytes(mediaBytes),
          formattedDb: formatBytes(dbContentBytes),
        },
      };
    });

    return NextResponse.json({ projects });
  } catch (error) {
    console.error("Erro ao listar todos os projetos no painel admin:", error);
    return NextResponse.json({ error: "Erro ao consultar projetos" }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  const currentUser = await getCurrentUser();
  if (!currentUser || !isPlatformAdmin(currentUser)) {
    return NextResponse.json({ error: "Acesso restrito a administradores" }, { status: 403 });
  }

  try {
    const body = await request.json();
    const { projectId, name, description, ownerId } = body;

    if (!projectId) {
      return NextResponse.json({ error: "projectId é obrigatório" }, { status: 400 });
    }

    const updated = await prisma.world.update({
      where: { id: projectId },
      data: {
        ...(typeof name === "string" && name.trim() ? { name: name.trim() } : {}),
        ...(description !== undefined
          ? { description: description ? String(description).trim() : null }
          : {}),
        ...(typeof ownerId === "string" && ownerId ? { ownerId } : {}),
      },
      include: {
        owner: { select: { id: true, name: true, email: true } },
      },
    });

    return NextResponse.json({ success: true, project: updated });
  } catch (error) {
    console.error("Erro ao editar projeto como admin:", error);
    return NextResponse.json({ error: "Erro ao atualizar projeto" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const currentUser = await getCurrentUser();
  if (!currentUser || !isPlatformAdmin(currentUser)) {
    return NextResponse.json({ error: "Acesso restrito a administradores" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const projectId = searchParams.get("projectId");

  if (!projectId) {
    return NextResponse.json({ error: "projectId é obrigatório" }, { status: 400 });
  }

  try {
    const mediaFiles = await prisma.projectMedia.findMany({
      where: { projectId },
      select: { filename: true },
    });

    await prisma.world.delete({ where: { id: projectId } });

    // Limpa arquivos órfãos do disco persistente
    for (const m of mediaFiles) {
      const stillReferenced = await prisma.projectMedia.count({
        where: { filename: m.filename },
      });
      if (stillReferenced === 0) {
        await removeUploadedFileFromDisk(m.filename);
      }
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Erro ao excluir projeto no painel admin:", error);
    return NextResponse.json({ error: "Erro ao excluir projeto" }, { status: 500 });
  }
}
