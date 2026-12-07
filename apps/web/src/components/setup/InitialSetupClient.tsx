"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Sparkles,
  ShieldCheck,
  User,
  Mail,
  Lock,
  Globe,
  FolderPlus,
  CheckCircle2,
  ArrowRight,
  Users,
  BookOpen,
  Server,
  ChevronDown,
  ChevronUp,
} from "lucide-react";

type StarterMode = "empty" | "custom" | "demo";

export function InitialSetupClient() {
  const router = useRouter();

  // Etapa 1: Credenciais do Administrador
  const [adminName, setAdminName] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [adminPasswordConfirm, setAdminPasswordConfirm] = useState("");

  // Etapa 2: Configurações da Instância
  const [siteName, setSiteName] = useState("WorldBuild Hub");
  const [siteSubtitle, setSiteSubtitle] = useState(
    "Plataforma de Criação de Mundos, Campanhas & Wikis Visuais"
  );
  const [allowRegistration, setAllowRegistration] = useState(false);

  // Etapa 3: Projeto Inicial
  const [starterMode, setStarterMode] = useState<StarterMode>("custom");
  const [firstWorldName, setFirstWorldName] = useState("");
  const [firstWorldDescription, setFirstWorldDescription] = useState("");

  // Etapa 4 (Opcional): Servidor de E-mail (SMTP)
  const [showSmtpSection, setShowSmtpSection] = useState(false);
  const [smtpHost, setSmtpHost] = useState("");
  const [smtpPort, setSmtpPort] = useState("587");
  const [smtpSecure, setSmtpSecure] = useState(false);
  const [smtpUser, setSmtpUser] = useState("");
  const [smtpPassword, setSmtpPassword] = useState("");
  const [smtpFromEmail, setSmtpFromEmail] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (adminPassword.length < 8) {
      setError("A senha do administrador deve conter pelo menos 8 caracteres.");
      return;
    }

    if (adminPassword !== adminPasswordConfirm) {
      setError("A confirmação de senha não coincide com a senha informada.");
      return;
    }

    if (starterMode === "custom" && !firstWorldName.trim()) {
      setError("Informe o nome do seu primeiro mundo/projeto ou escolha começar com o painel vazio.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          adminName,
          adminEmail,
          adminPassword,
          siteName,
          siteSubtitle,
          allowRegistration,
          defaultTheme: "dark",
          starterMode,
          firstWorldName,
          firstWorldDescription,
          ...(smtpHost.trim()
            ? {
                smtpHost: smtpHost.trim(),
                smtpPort: Number(smtpPort) || 587,
                smtpSecure,
                smtpUser: smtpUser.trim(),
                smtpPassword,
                smtpFromEmail: smtpFromEmail.trim() || smtpUser.trim(),
                smtpFromName: siteName.trim() || "WorldBuild Hub",
              }
            : {}),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Falha ao concluir o setup inicial.");
      }

      router.push(data.redirectTo || "/");
      router.refresh();
    } catch (err: any) {
      setError(err.message || "Ocorreu um erro inesperado durante a configuração.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-[#090b10] px-4 py-10 selection:bg-amber-500/30 selection:text-amber-200">
      <div className="w-full max-w-2xl rounded-2xl border border-slate-800 bg-[#12151e]/95 p-8 shadow-2xl backdrop-blur-xl">
        {/* Cabeçalho */}
        <div className="flex items-start gap-4 pb-6 border-b border-slate-800/80">
          <div className="h-12 w-12 shrink-0 rounded-xl bg-gradient-to-br from-amber-500 to-amber-700 flex items-center justify-center shadow-lg shadow-amber-900/40">
            <Sparkles className="h-6 w-6 text-black" />
          </div>
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300 mb-1.5">
              <ShieldCheck className="h-3.5 w-3.5" />
              Configuração Exclusiva de Primeiro Deploy
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-white">
              Bem-vindo ao seu servidor WorldBuild Hub
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              Defina as credenciais do administrador principal e as políticas iniciais desta instância.
              Assim que concluída, esta página será bloqueada permanentemente.
            </p>
          </div>
        </div>

        {error && (
          <div className="mt-5 p-3.5 rounded-lg bg-rose-950/40 border border-rose-500/40 text-xs text-rose-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-6">
          {/* Bloco 1: Administrador Principal */}
          <section className="space-y-3.5">
            <h2 className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-2">
              <User className="h-3.5 w-3.5" />
              1. Conta do Administrador Principal
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">
                  Nome ou Alcunha
                </label>
                <div className="relative">
                  <User className="h-4 w-4 text-slate-500 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    required
                    value={adminName}
                    onChange={(e) => setAdminName(e.target.value)}
                    placeholder="Ex: Rodrigo Danieli"
                    className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#181c28] border border-slate-700/80 text-sm text-slate-100 placeholder-slate-500 outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">
                  E-mail Administrativo
                </label>
                <div className="relative">
                  <Mail className="h-4 w-4 text-slate-500 absolute left-3 top-2.5" />
                  <input
                    type="email"
                    required
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    placeholder="admin@anace.dev"
                    className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#181c28] border border-slate-700/80 text-sm text-slate-100 placeholder-slate-500 outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">
                  Senha Forte (mín. 8 caracteres)
                </label>
                <div className="relative">
                  <Lock className="h-4 w-4 text-slate-500 absolute left-3 top-2.5" />
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#181c28] border border-slate-700/80 text-sm text-slate-100 placeholder-slate-500 outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">
                  Confirmar Senha
                </label>
                <div className="relative">
                  <Lock className="h-4 w-4 text-slate-500 absolute left-3 top-2.5" />
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={adminPasswordConfirm}
                    onChange={(e) => setAdminPasswordConfirm(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#181c28] border border-slate-700/80 text-sm text-slate-100 placeholder-slate-500 outline-none focus:border-amber-500"
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Bloco 2: Identidade & Políticas do Servidor */}
          <section className="space-y-3.5 pt-4 border-t border-slate-800/70">
            <h2 className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-2">
              <Globe className="h-3.5 w-3.5" />
              2. Identidade & Acesso da Instância
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">
                  Nome do Portal
                </label>
                <input
                  type="text"
                  required
                  value={siteName}
                  onChange={(e) => setSiteName(e.target.value)}
                  placeholder="WorldBuild Hub"
                  className="w-full px-3 py-2 rounded-lg bg-[#181c28] border border-slate-700/80 text-sm text-slate-100 placeholder-slate-500 outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">
                  Subtítulo / Descrição Curta
                </label>
                <input
                  type="text"
                  value={siteSubtitle}
                  onChange={(e) => setSiteSubtitle(e.target.value)}
                  placeholder="Campanhas & Wikis"
                  className="w-full px-3 py-2 rounded-lg bg-[#181c28] border border-slate-700/80 text-sm text-slate-100 placeholder-slate-500 outline-none focus:border-amber-500"
                />
              </div>
            </div>

            <label className="flex items-start gap-3 p-3.5 rounded-xl bg-[#181c28]/80 border border-slate-800 cursor-pointer hover:border-slate-700 transition">
              <input
                type="checkbox"
                checked={allowRegistration}
                onChange={(e) => setAllowRegistration(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-600 bg-slate-900 text-amber-500 focus:ring-amber-500"
              />
              <div>
                <div className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                  <Users className="h-3.5 w-3.5 text-amber-400" />
                  Permitir cadastro público de novas contas na tela de login
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Desmarcado (recomendado para uso privado): apenas contas autorizadas entram, e
                  você ainda pode compartilhar páginas/mundos via links públicos de leitura.
                  Marcado: jogadores podem criar suas próprias contas em <code>/login</code>.
                </p>
              </div>
            </label>
          </section>

          {/* Bloco 3: Primeiro Projeto */}
          <section className="space-y-3.5 pt-4 border-t border-slate-800/70">
            <h2 className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-2">
              <FolderPlus className="h-3.5 w-3.5" />
              3. Ponto de Partida do Banco de Dados
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => setStarterMode("custom")}
                className={`p-3 rounded-xl border text-left transition ${
                  starterMode === "custom"
                    ? "border-amber-500 bg-amber-500/10"
                    : "border-slate-800 bg-[#181c28]/70 hover:border-slate-700"
                }`}
              >
                <div className="text-xs font-bold text-white flex items-center justify-between">
                  Criar Meu 1º Mundo
                  {starterMode === "custom" && <CheckCircle2 className="h-3.5 w-3.5 text-amber-400" />}
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  Inicia o banco limpo já criando seu primeiro projeto personalizado.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setStarterMode("empty")}
                className={`p-3 rounded-xl border text-left transition ${
                  starterMode === "empty"
                    ? "border-amber-500 bg-amber-500/10"
                    : "border-slate-800 bg-[#181c28]/70 hover:border-slate-700"
                }`}
              >
                <div className="text-xs font-bold text-white flex items-center justify-between">
                  Painel em Branco
                  {starterMode === "empty" && <CheckCircle2 className="h-3.5 w-3.5 text-amber-400" />}
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  Apenas cria sua conta de administrador e leva ao dashboard vazio.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setStarterMode("demo")}
                className={`p-3 rounded-xl border text-left transition ${
                  starterMode === "demo"
                    ? "border-amber-500 bg-amber-500/10"
                    : "border-slate-800 bg-[#181c28]/70 hover:border-slate-700"
                }`}
              >
                <div className="text-xs font-bold text-white flex items-center justify-between">
                  Mundo de Exemplo
                  {starterMode === "demo" && <CheckCircle2 className="h-3.5 w-3.5 text-amber-400" />}
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  Cria a campanha <em>Reino de Eldoria</em> na sua conta (sem usuários de teste).
                </p>
              </button>
            </div>

            {starterMode === "custom" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">
                    Nome do Primeiro Mundo / Campanha
                  </label>
                  <div className="relative">
                    <BookOpen className="h-4 w-4 text-slate-500 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      required
                      value={firstWorldName}
                      onChange={(e) => setFirstWorldName(e.target.value)}
                      placeholder="Ex: Crônicas de Anace"
                      className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#181c28] border border-slate-700/80 text-sm text-slate-100 placeholder-slate-500 outline-none focus:border-amber-500"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">
                    Descrição (Opcional)
                  </label>
                  <input
                    type="text"
                    value={firstWorldDescription}
                    onChange={(e) => setFirstWorldDescription(e.target.value)}
                    placeholder="Ambientação principal de fantasia..."
                    className="w-full px-3 py-2 rounded-lg bg-[#181c28] border border-slate-700/80 text-sm text-slate-100 placeholder-slate-500 outline-none focus:border-amber-500"
                  />
                </div>
              </div>
            )}
          </section>

          {/* Bloco 4 (Opcional): Servidor de E-mail SMTP */}
          <section className="space-y-3.5 pt-4 border-t border-slate-800/70">
            <button
              type="button"
              onClick={() => setShowSmtpSection(!showSmtpSection)}
              className="w-full flex items-center justify-between text-left py-1 group"
            >
              <span className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-2">
                <Server className="h-3.5 w-3.5" />
                4. Servidor de E-mail SMTP para Convites (Opcional)
              </span>
              <span className="text-[11px] text-slate-400 group-hover:text-slate-200 flex items-center gap-1">
                {showSmtpSection ? "Ocultar" : "Configurar agora"}
                {showSmtpSection ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </span>
            </button>

            {showSmtpSection && (
              <div className="p-4 rounded-xl bg-[#181c28]/70 border border-slate-800 space-y-3">
                <p className="text-[11px] text-slate-400">
                  Permite disparar convites automáticos por e-mail ao convidar novos usuários.
                  Você também poderá configurar ou editar o SMTP depois na área de Configurações.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="text-xs font-semibold text-slate-300 block mb-1">
                      Servidor SMTP (Host)
                    </label>
                    <input
                      type="text"
                      value={smtpHost}
                      onChange={(e) => setSmtpHost(e.target.value)}
                      placeholder="Ex: smtp.hostinger.com"
                      className="w-full px-3 py-2 rounded-lg bg-[#12151e] border border-slate-700/80 text-sm text-slate-100 placeholder-slate-500 outline-none focus:border-amber-500"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-300 block mb-1">
                      Porta
                    </label>
                    <input
                      type="number"
                      value={smtpPort}
                      onChange={(e) => {
                        setSmtpPort(e.target.value);
                        if (e.target.value === "465") setSmtpSecure(true);
                        if (e.target.value === "587") setSmtpSecure(false);
                      }}
                      placeholder="587"
                      className="w-full px-3 py-2 rounded-lg bg-[#12151e] border border-slate-700/80 text-sm text-slate-100 placeholder-slate-500 outline-none focus:border-amber-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-300 block mb-1">
                      Usuário SMTP
                    </label>
                    <input
                      type="text"
                      value={smtpUser}
                      onChange={(e) => setSmtpUser(e.target.value)}
                      placeholder="contato@anace.dev"
                      className="w-full px-3 py-2 rounded-lg bg-[#12151e] border border-slate-700/80 text-sm text-slate-100 placeholder-slate-500 outline-none focus:border-amber-500"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-300 block mb-1">
                      Senha SMTP
                    </label>
                    <input
                      type="password"
                      value={smtpPassword}
                      onChange={(e) => setSmtpPassword(e.target.value)}
                      placeholder="••••••••••••"
                      className="w-full px-3 py-2 rounded-lg bg-[#12151e] border border-slate-700/80 text-sm text-slate-100 placeholder-slate-500 outline-none focus:border-amber-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                  <div>
                    <label className="text-xs font-semibold text-slate-300 block mb-1">
                      E-mail Remetente (Opcional)
                    </label>
                    <input
                      type="email"
                      value={smtpFromEmail}
                      onChange={(e) => setSmtpFromEmail(e.target.value)}
                      placeholder="Mesmo do usuário SMTP se vazio"
                      className="w-full px-3 py-2 rounded-lg bg-[#12151e] border border-slate-700/80 text-sm text-slate-100 placeholder-slate-500 outline-none focus:border-amber-500"
                    />
                  </div>
                  <label className="flex items-center gap-2 pt-4 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={smtpSecure}
                      onChange={(e) => setSmtpSecure(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-600 bg-slate-900 text-amber-500"
                    />
                    <span className="text-xs text-slate-300">
                      Usar SSL/TLS direto (Porta 465)
                    </span>
                  </label>
                </div>
              </div>
            )}
          </section>

          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-bold text-sm transition shadow-lg shadow-amber-950/50 disabled:opacity-50"
          >
            {loading ? "Inicializando Servidor e Banco..." : "Concluir Setup Inicial e Acessar Painel"}
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
