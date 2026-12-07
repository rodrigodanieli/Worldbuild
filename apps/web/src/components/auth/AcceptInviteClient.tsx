"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Sparkles, User, Lock, Mail, ShieldCheck, ArrowRight, AlertCircle } from "lucide-react";
import Link from "next/link";

interface InviteInfo {
  email: string;
  role: "admin" | "default" | "guest";
  invitedByName: string;
  expiresAt: string;
  siteName: string;
}

export function AcceptInviteClient({ token }: { token: string }) {
  const router = useRouter();
  const [invite, setInvite] = useState<InviteInfo | null>(null);
  const [loadingInfo, setLoadingInfo] = useState(true);
  const [infoError, setInfoError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    async function loadInvite() {
      try {
        const res = await fetch(`/api/invite/${token}`);
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Convite inválido ou expirado.");
        }
        setInvite(data.invite);
      } catch (err: any) {
        setInfoError(err.message || "Não foi possível carregar este convite.");
      } finally {
        setLoadingInfo(false);
      }
    }
    loadInvite();
  }, [token]);

  const roleBadgeLabel = (role?: string) => {
    if (role === "admin") return "Administrador da Plataforma";
    if (role === "guest") return "Convidado (Visualização Compartilhada)";
    return "Usuário Padrão (Criador de Projetos)";
  };

  const handleAccept = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (password.length < 8) {
      setSubmitError("A senha deve ter pelo menos 8 caracteres.");
      return;
    }
    if (password !== confirmPassword) {
      setSubmitError("A confirmação de senha não confere.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/invite/${token}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Erro ao finalizar cadastro.");
      }
      router.push("/");
      router.refresh();
    } catch (err: any) {
      setSubmitError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingInfo) {
    return (
      <div className="min-h-screen w-screen flex items-center justify-center bg-[#090b10] text-slate-300 text-sm">
        Validando seu convite...
      </div>
    );
  }

  if (infoError || !invite) {
    return (
      <div className="min-h-screen w-screen flex items-center justify-center bg-[#090b10] px-4">
        <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-[#12151e] p-8 text-center shadow-2xl">
          <AlertCircle className="h-10 w-10 text-rose-400 mx-auto mb-3" />
          <h2 className="text-lg font-bold text-white">Convite Indisponível</h2>
          <p className="text-xs text-slate-400 mt-2">{infoError}</p>
          <Link
            href="/login"
            className="mt-6 inline-flex items-center justify-center px-5 py-2.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-black font-bold text-xs transition"
          >
            Ir para Tela de Login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-screen flex items-center justify-center bg-[#090b10] px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-[#12151e]/95 p-8 shadow-2xl backdrop-blur-xl">
        <div className="flex flex-col items-center text-center mb-6">
          <div className="h-12 w-12 rounded-xl bg-gradient-to-br from-amber-500 to-amber-700 flex items-center justify-center shadow-lg shadow-amber-900/40 mb-3">
            <Sparkles className="h-6 w-6 text-black" />
          </div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300 mb-2">
            <ShieldCheck className="h-3.5 w-3.5" />
            {roleBadgeLabel(invite.role)}
          </div>
          <h1 className="text-2xl font-bold text-white">Finalizar Cadastro</h1>
          <p className="text-xs text-slate-400 mt-1">
            <strong>{invite.invitedByName}</strong> convidou você para acessar o{" "}
            <strong>{invite.siteName}</strong>. Defina seu nome e senha abaixo.
          </p>
        </div>

        {submitError && (
          <div className="mb-4 p-3 rounded-lg bg-rose-950/40 border border-rose-500/40 text-xs text-rose-300">
            {submitError}
          </div>
        )}

        <form onSubmit={handleAccept} className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-slate-300 block mb-1">
              E-mail do Convite
            </label>
            <div className="relative">
              <Mail className="h-4 w-4 text-slate-500 absolute left-3 top-2.5" />
              <input
                type="email"
                disabled
                value={invite.email}
                className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#141721] border border-slate-800 text-sm text-slate-400 cursor-not-allowed"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-300 block mb-1">
              Seu Nome ou Alcunha
            </label>
            <div className="relative">
              <User className="h-4 w-4 text-slate-500 absolute left-3 top-2.5" />
              <input
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Como você quer ser identificado"
                className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#181c28] border border-slate-700/80 text-sm text-slate-100 placeholder-slate-500 outline-none focus:border-amber-500"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-300 block mb-1">
              Criar Senha (mín. 8 caracteres)
            </label>
            <div className="relative">
              <Lock className="h-4 w-4 text-slate-500 absolute left-3 top-2.5" />
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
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
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#181c28] border border-slate-700/80 text-sm text-slate-100 placeholder-slate-500 outline-none focus:border-amber-500"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full mt-2 flex items-center justify-center gap-2 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-black font-bold text-sm transition shadow-lg shadow-amber-950/40 disabled:opacity-50"
          >
            {submitting ? "Criando sua conta..." : "Ativar Conta e Entrar"}
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
