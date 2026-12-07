import { NextResponse } from "next/server";
import { prisma, verifyPassword } from "@worldbuild/database";
import { setSessionCookie } from "@/lib/auth";
import { getSystemSetupState } from "@/lib/setup";

export async function POST(request: Request) {
  try {
    const setupState = await getSystemSetupState();
    if (setupState.needsSetup) {
      return NextResponse.json(
        {
          error: "O servidor ainda não foi inicializado. Acesse /setup para configurar o administrador.",
          needsSetup: true,
        },
        { status: 403 }
      );
    }

    const { email, password } = await request.json();

    if (!email || !password) {
      return NextResponse.json(
        { error: "E-mail e senha são obrigatórios" },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { email: String(email).toLowerCase().trim() },
      include: { settings: true },
    });

    if (!user || !verifyPassword(String(password), user.passwordHash)) {
      return NextResponse.json(
        { error: "Credenciais inválidas. Verifique o e-mail e a senha." },
        { status: 401 }
      );
    }

    await setSessionCookie(user.id);

    let settings = {};
    if (user.settings?.settings) {
      try {
        settings = JSON.parse(user.settings.settings);
      } catch {
        settings = {};
      }
    }

    return NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        settings,
      },
    });
  } catch (error) {
    console.error("Erro no login:", error);
    return NextResponse.json({ error: "Erro interno no servidor" }, { status: 500 });
  }
}
