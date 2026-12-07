import { cookies } from "next/headers";
import crypto from "node:crypto";
import { prisma } from "@worldbuild/database";

export const SESSION_COOKIE_NAME = "worldbuild_session";
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 dias

export interface CurrentUser {
  id: string;
  email: string;
  name: string;
  role: string;
  avatarUrl: string | null;
  settings: Record<string, any>;
}

function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET?.trim();
  if (secret && secret.length >= 16) {
    return secret;
  }
  if (process.env.NODE_ENV === "production") {
    console.warn(
      "⚠️ [Security] SESSION_SECRET ausente ou muito curto em produção! Defina uma chave forte (>= 32 caracteres) nas variáveis de ambiente."
    );
  }
  return secret || "worldbuild-dev-fallback-secret-change-in-prod";
}

/**
 * Gera um token de sessão assinado com HMAC-SHA256: `<userId>.<expiresAt>.<signature>`
 * Impede falsificação de cookies em produção mesmo se um ID de usuário for conhecido.
 */
export function signSessionToken(userId: string): string {
  const expiresAt = Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SECONDS;
  const payload = `${userId}.${expiresAt}`;
  const sig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(payload)
    .digest("hex");
  return `${payload}.${sig}`;
}

/**
 * Verifica a assinatura HMAC e validade temporal do token de sessão.
 */
export function verifySessionToken(rawToken: string): string | null {
  const parts = rawToken.split(".");
  if (parts.length !== 3) {
    // Em ambiente estritamente de desenvolvimento local, aceita cookie legado sem assinatura se não houver ponto
    if (process.env.NODE_ENV !== "production" && parts.length === 1 && rawToken.length > 0) {
      return rawToken;
    }
    return null;
  }

  const [userId, expiresStr, providedSig] = parts;
  if (!userId || !expiresStr || !providedSig) return null;

  const expiresAt = Number(expiresStr);
  if (!Number.isFinite(expiresAt) || expiresAt < Math.floor(Date.now() / 1000)) {
    return null;
  }

  const expectedSig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(`${userId}.${expiresStr}`)
    .digest("hex");

  const expectedBuf = Buffer.from(expectedSig, "hex");
  const providedBuf = Buffer.from(providedSig, "hex");
  if (expectedBuf.length !== providedBuf.length) return null;

  if (!crypto.timingSafeEqual(expectedBuf, providedBuf)) {
    return null;
  }

  return userId;
}

/**
 * Grava o cookie HTTP-only assinado da sessão do usuário
 */
export async function setSessionCookie(userId: string): Promise<void> {
  const cookieStore = await cookies();
  const signedToken = signSessionToken(userId);
  const isSecure =
    process.env.NODE_ENV === "production" && process.env.COOKIE_INSECURE !== "true";

  cookieStore.set(SESSION_COOKIE_NAME, signedToken, {
    httpOnly: true,
    secure: isSecure,
    sameSite: "lax",
    maxAge: SESSION_MAX_AGE_SECONDS,
    path: "/",
  });
}

/**
 * Obtém o usuário atualmente autenticado via cookie de sessão assinado
 */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  try {
    const cookieStore = await cookies();
    const rawCookie = cookieStore.get(SESSION_COOKIE_NAME)?.value;

    if (!rawCookie) {
      return null;
    }

    const sessionUserId = verifySessionToken(rawCookie);
    if (!sessionUserId) {
      return null;
    }

    const user = await prisma.user.findUnique({
      where: { id: sessionUserId },
      include: { settings: true },
    });

    if (!user) {
      return null;
    }

    let parsedSettings = {};
    if (user.settings?.settings) {
      try {
        parsedSettings = JSON.parse(user.settings.settings);
      } catch {
        parsedSettings = {};
      }
    }

    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      avatarUrl: user.avatarUrl ?? null,
      settings: parsedSettings,
    };
  } catch (error) {
    console.error("Erro ao verificar sessão do usuário:", error);
    return null;
  }
}
