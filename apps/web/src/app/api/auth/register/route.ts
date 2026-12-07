import { NextResponse } from "next/server";
import { prisma, hashPassword } from "@worldbuild/database";
import { setSessionCookie } from "@/lib/auth";
import { getSystemSetupState } from "@/lib/setup";

export async function POST(request: Request) {
  try {
    const setupState = await getSystemSetupState();

    if (setupState.needsSetup) {
      return NextResponse.json(
        {
          error: "Conclua primeiro o Setup Inicial do administrador em /setup.",
          needsSetup: true,
        },
        { status: 403 }
      );
    }

    if (!setupState.allowRegistration) {
      return NextResponse.json(
        {
          error:
            "O cadastro público de novas contas está desativado pelo administrador desta instância.",
        },
        { status: 403 }
      );
    }

    const { email, password, name } = await request.json();

    if (!email || !password || !name) {
      return NextResponse.json(
        { error: "Nome, e-mail e senha são obrigatórios" },
        { status: 400 }
      );
    }

    if (String(password).length < 8) {
      return NextResponse.json(
        { error: "A senha deve ter pelo menos 8 caracteres" },
        { status: 400 }
      );
    }

    const normalizedEmail = String(email).toLowerCase().trim();

    const existing = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (existing) {
      return NextResponse.json(
        { error: "Já existe uma conta cadastrada com este e-mail" },
        { status: 409 }
      );
    }

    const newUser = await prisma.user.create({
      data: {
        email: normalizedEmail,
        name: String(name).trim(),
        passwordHash: hashPassword(String(password)),
        role: "user",
        settings: {
          create: {
            settings: JSON.stringify({
              theme: setupState.defaultTheme || "dark",
              showDmSecrets: true,
              editorFontSize: "normal",
            }),
          },
        },
      },
      include: { settings: true },
    });

    await setSessionCookie(newUser.id);

    return NextResponse.json(
      {
        user: {
          id: newUser.id,
          email: newUser.email,
          name: newUser.name,
          role: newUser.role,
          settings: JSON.parse(newUser.settings!.settings),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Erro no cadastro:", error);
    return NextResponse.json({ error: "Erro interno ao cadastrar usuário" }, { status: 500 });
  }
}
