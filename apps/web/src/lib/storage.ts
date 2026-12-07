import fs from "node:fs/promises";
import path from "node:path";

/**
 * Resolve o diretório principal de armazenamento persistente de mídias enviadas.
 * Em produção (Hostinger / Docker), deve apontar via `UPLOAD_DIR` para fora da pasta
 * de build (ex.: `/home/u421602128/worldbuild_storage/uploads`), garantindo que nenhum
 * deploy ou rollback do CI/CD apague as imagens, áudios ou vídeos enviados pelos usuários.
 */
export function getPrimaryUploadDir(): string {
  const customDir = process.env.UPLOAD_DIR?.trim();
  if (customDir) {
    return path.resolve(customDir);
  }
  return path.join(process.cwd(), "public", "uploads");
}

/**
 * Retorna a lista ordenada de diretórios candidatos para leitura de arquivos de mídia
 * (priorizando `UPLOAD_DIR` persistente e mantendo fallback legado).
 */
export function getUploadSearchPaths(filename: string): string[] {
  const paths: string[] = [];
  const customDir = process.env.UPLOAD_DIR?.trim();
  if (customDir) {
    paths.push(path.join(path.resolve(customDir), filename));
  }
  paths.push(
    path.join(process.cwd(), "public", "uploads", filename),
    path.join(process.cwd(), "apps", "web", "public", "uploads", filename),
    path.join("/app", "storage", "uploads", filename),
    path.join("/app", "apps", "web", "public", "uploads", filename)
  );
  return Array.from(new Set(paths));
}

/**
 * Remove um arquivo físico de mídia de todos os diretórios de upload conhecidos sem lançar erro caso já não exista.
 */
export async function removeUploadedFileFromDisk(filename: string): Promise<void> {
  if (!filename || filename.includes("..") || filename.includes("/") || filename.includes("\\")) {
    return;
  }
  for (const candidate of getUploadSearchPaths(filename)) {
    await fs.unlink(candidate).catch(() => {});
  }
}
