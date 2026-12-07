import crypto from "node:crypto";
import nodemailer from "nodemailer";
import { prisma } from "@worldbuild/database";

function getEncryptionKey(): Buffer {
  const secret =
    process.env.SESSION_SECRET?.trim() || "worldbuild-dev-fallback-secret-change-in-prod";
  return crypto.createHash("sha256").update(secret).digest();
}

/**
 * Criptografa a senha SMTP com AES-256-GCM antes de salvar no MySQL
 */
export function encryptSmtpPassword(plainPassword: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", getEncryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plainPassword, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString("hex")}:${authTag.toString("hex")}:${encrypted.toString("hex")}`;
}

/**
 * Descriptografa a senha SMTP armazenada no MySQL
 */
export function decryptSmtpPassword(encryptedPayload: string | null | undefined): string {
  if (!encryptedPayload) return "";
  const parts = encryptedPayload.split(":");
  if (parts.length !== 3) return "";
  try {
    const [ivHex, tagHex, dataHex] = parts;
    const decipher = crypto.createDecipheriv(
      "aes-256-gcm",
      getEncryptionKey(),
      Buffer.from(ivHex, "hex")
    );
    decipher.setAuthTag(Buffer.from(tagHex, "hex"));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(dataHex, "hex")),
      decipher.final(),
    ]);
    return decrypted.toString("utf8");
  } catch {
    return "";
  }
}

export interface SmtpSettingsInput {
  smtpHost: string;
  smtpPort: number;
  smtpSecure: boolean;
  smtpUser: string;
  smtpPassword?: string;
  smtpFromEmail?: string;
  smtpFromName?: string;
}

export async function getActiveSmtpConfig() {
  const config = await prisma.systemConfig.findUnique({ where: { id: "global" } });
  if (!config || !config.smtpHost || !config.smtpUser || !config.smtpPasswordEnc) {
    return null;
  }
  const password = decryptSmtpPassword(config.smtpPasswordEnc);
  if (!password) return null;

  return {
    siteName: config.siteName || "WorldBuild Hub",
    host: config.smtpHost,
    port: config.smtpPort || 587,
    secure: config.smtpSecure ?? config.smtpPort === 465,
    user: config.smtpUser,
    password,
    fromEmail: config.smtpFromEmail || config.smtpUser,
    fromName: config.smtpFromName || config.siteName || "WorldBuild Hub",
  };
}

export async function sendInvitationEmail(params: {
  toEmail: string;
  role: string;
  invitedByName: string;
  inviteUrl: string;
}): Promise<{ sent: boolean; error?: string }> {
  const smtp = await getActiveSmtpConfig();
  if (!smtp) {
    return {
      sent: false,
      error:
        "Servidor SMTP ainda não configurado. O convite foi criado e você pode copiar o link direto ou configurar o SMTP nas Configurações.",
    };
  }

  const roleLabels: Record<string, string> = {
    admin: "Administrador da Plataforma",
    default: "Criador / Mestre (Usuário Padrão)",
    guest: "Convidado (Visualização Compartilhada)",
  };
  const roleLabel = roleLabels[params.role] || "Usuário";

  try {
    const transporter = nodemailer.createTransport({
      host: smtp.host,
      port: smtp.port,
      secure: smtp.secure,
      auth: {
        user: smtp.user,
        pass: smtp.password,
      },
    });

    await transporter.sendMail({
      from: `"${smtp.fromName}" <${smtp.fromEmail}>`,
      to: params.toEmail,
      subject: `Convite para acessar ${smtp.siteName}`,
      text: `Olá!\n\n${params.invitedByName} convidou você para acessar o ${smtp.siteName} com o perfil "${roleLabel}".\n\nFinalize seu cadastro definindo seu nome e senha através do link abaixo:\n${params.inviteUrl}\n\nEste convite expira em 7 dias.`,
      html: `
        <div style="font-family: system-ui, -apple-system, sans-serif; background-color: #090b10; color: #f1f5f9; padding: 32px; border-radius: 16px; max-width: 560px; margin: 0 auto; border: 1px solid #1e293b;">
          <h2 style="color: #fbbf24; margin-top: 0;">🏰 Convite para ${smtp.siteName}</h2>
          <p style="font-size: 14px; line-height: 1.6; color: #cbd5e1;">
            <strong>${params.invitedByName}</strong> convidou você para participar da plataforma com o nível de acesso:
            <strong style="color: #fbbf24;">${roleLabel}</strong>.
          </p>
          <p style="font-size: 14px; line-height: 1.6; color: #cbd5e1;">
            Clique no botão abaixo para finalizar seu cadastro definindo seu nome e sua senha de acesso:
          </p>
          <div style="margin: 28px 0;">
            <a href="${params.inviteUrl}" style="background-color: #f59e0b; color: #000000; font-weight: 700; text-decoration: none; padding: 12px 24px; border-radius: 10px; display: inline-block; font-size: 14px;">
              Finalizar Meu Cadastro
            </a>
          </div>
          <p style="font-size: 12px; color: #64748b; word-break: break-all;">
            Ou copie e cole este link no navegador:<br/>
            <a href="${params.inviteUrl}" style="color: #38bdf8;">${params.inviteUrl}</a>
          </p>
        </div>
      `,
    });

    return { sent: true };
  } catch (err: any) {
    console.error("Erro ao disparar e-mail de convite via SMTP:", err);
    return {
      sent: false,
      error: err?.message || "Falha ao conectar ou autenticar no servidor SMTP.",
    };
  }
}

export async function testSmtpConnection(input: SmtpSettingsInput & { useSavedPassword?: boolean }) {
  let password = input.smtpPassword || "";
  if (!password && input.useSavedPassword) {
    const cfg = await prisma.systemConfig.findUnique({ where: { id: "global" } });
    password = decryptSmtpPassword(cfg?.smtpPasswordEnc);
  }

  if (!input.smtpHost || !input.smtpUser || !password) {
    throw new Error("Servidor SMTP, usuário e senha são obrigatórios para testar a conexão.");
  }

  const transporter = nodemailer.createTransport({
    host: input.smtpHost.trim(),
    port: Number(input.smtpPort) || 587,
    secure: Boolean(input.smtpSecure),
    auth: {
      user: input.smtpUser.trim(),
      pass: password,
    },
  });

  await transporter.verify();
  return true;
}
