/**
 * Resolve a URL base pública da aplicação para links externos (ex.: convites por e-mail).
 * Prioriza a variável de ambiente `APP_URL` (ou `NEXT_PUBLIC_APP_URL`) e,
 * como fallback, utiliza cabeçalhos de proxy reverso (`x-forwarded-host` / `host`),
 * evitando que endereços internos de bind como `0.0.0.0:3000` vazem em links.
 */
export function getAppBaseUrl(request?: Request): string {
  const envUrl = (process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL || "").trim();
  if (envUrl) {
    const cleaned = envUrl.replace(/\/+$/, "");
    if (/^https?:\/\//i.test(cleaned)) {
      return cleaned;
    }
    const isLocal = /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(cleaned);
    return `${isLocal ? "http" : "https"}://${cleaned}`;
  }

  if (request) {
    const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
    const hostHeader = request.headers.get("host")?.split(",")[0]?.trim();
    const rawHost = forwardedHost || hostHeader;

    if (rawHost && !rawHost.startsWith("0.0.0.0")) {
      const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
      const proto =
        forwardedProto ||
        (rawHost.startsWith("localhost") || rawHost.startsWith("127.0.0.1") ? "http" : "https");
      return `${proto}://${rawHost}`.replace(/\/+$/, "");
    }

    const origin = new URL(request.url).origin;
    return origin.replace("://0.0.0.0", "://localhost");
  }

  return "http://localhost:3000";
}
