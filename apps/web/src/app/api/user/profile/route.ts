import { NextResponse } from "next/server";
import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { prisma, hashPassword, verifyPassword } from "@worldbuild/database";
import { getCurrentUser } from "@/lib/auth";
import { getPrimaryUploadDir } from "@/lib/storage";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }
  return NextResponse.json({ user });
}

export async function PUT(request: Request) {
  const currentUser = await getCurrentUser();
  if (!currentUser) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  try {
    const contentType = request.headers.get("content-type") || "";
    let name: string | undefined;
    let avatarUrl: string | null | undefined;
    let currentPassword: string | undefined;
    let newPassword: string | undefined;
    let settingsPatch: Record<string, any> | undefined;

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const rawName = formData.get("name");
      if (typeof rawName === "string" && rawName.trim()) {
        name = rawName.trim();
      }
      const removeAvatar = formData.get("removeAvatar") === "true";
      if (removeAvatar) {
        avatarUrl = null;
      }

      const avatarFile = formData.get("avatarFile") as File | null;
      if (avatarFile && avatarFile.size > 0) {
        if (!avatarFile.type.startsWith("image/")) {
          return NextResponse.json(
            { error: "O avatar deve ser um arquivo de imagem (PNG, JPG, WebP, GIF)." },
            { status: 400 }
          );
        }
        if (avatarFile.size > 5 * 1024 * 1024) {
          return NextResponse.json(
            { error: "A imagem de avatar deve ter no máximo 5 MB." },
            { status: 400 }
          );
        }

        const buffer = Buffer.from(await avatarFile.arrayBuffer());
        const hash = crypto.createHash("sha256").update(buffer).digest("hex").slice(0, 20);
        const ext = path.extname(avatarFile.name).toLowerCase() || ".png";
        const filename = `avatar_${currentUser.id.slice(0, 8)}_${hash}${ext}`;
        const uploadDir = getPrimaryUploadDir();
        await fs.mkdir(uploadDir, { recursive: true });
        await fs.writeFile(path.join(uploadDir, filename), buffer);
        avatarUrl = `/uploads/${filename}`;
      }
    } else {
      const body = await request.json();
      if (typeof body.name === "string" && body.name.trim()) {
        name = body.name.trim();
      }
      if (body.avatarUrl !== undefined) {
        avatarUrl = body.avatarUrl ? String(body.avatarUrl).trim() : null;
      }
      if (typeof body.currentPassword === "string") currentPassword = body.currentPassword;
      if (typeof body.newPassword === "string") newPassword = body.newPassword;
      if (body.settings && typeof body.settings === "object") {
        settingsPatch = body.settings;
      }
    }

    const updateData: Record<string, any> = {};
    if (name !== undefined) {
      if (name.length < 2) {
        return NextResponse.json(
          { error: "O nome deve ter pelo menos 2 caracteres." },
          { status: 400 }
        );
      }
      updateData.name = name;
    }
    if (avatarUrl !== undefined) {
      updateData.avatarUrl = avatarUrl;
    }

    if (newPassword) {
      if (newPassword.length < 8) {
        return NextResponse.json(
          { error: "A nova senha deve ter pelo menos 8 caracteres." },
          { status: 400 }
        );
      }
      const dbUser = await prisma.user.findUnique({ where: { id: currentUser.id } });
      if (!dbUser || !currentPassword || !verifyPassword(currentPassword, dbUser.passwordHash)) {
        return NextResponse.json(
          { error: "A senha atual informada está incorreta." },
          { status: 400 }
        );
      }
      updateData.passwordHash = hashPassword(newPassword);
    }

    const updatedUser = await prisma.user.update({
      where: { id: currentUser.id },
      data: updateData,
      include: { settings: true },
    });

    let mergedSettings: Record<string, any> = {};
    try {
      mergedSettings = updatedUser.settings?.settings
        ? JSON.parse(updatedUser.settings.settings)
        : {};
    } catch {}

    if (settingsPatch) {
      mergedSettings = { ...mergedSettings, ...settingsPatch };
      await prisma.userSettings.upsert({
        where: { userId: currentUser.id },
        update: { settings: JSON.stringify(mergedSettings) },
        create: { userId: currentUser.id, settings: JSON.stringify(mergedSettings) },
      });
    }

    return NextResponse.json({
      success: true,
      user: {
        id: updatedUser.id,
        name: updatedUser.name,
        email: updatedUser.email,
        role: updatedUser.role,
        avatarUrl: updatedUser.avatarUrl,
        settings: mergedSettings,
      },
    });
  } catch (error) {
    console.error("Erro ao atualizar perfil do usuário:", error);
    return NextResponse.json({ error: "Erro ao salvar preferências do perfil" }, { status: 500 });
  }
}
