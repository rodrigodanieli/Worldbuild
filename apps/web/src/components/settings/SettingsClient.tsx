"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ProjectHeader } from "@/components/layout/ProjectHeader";
import {
  User,
  Mail,
  Server,
  Users,
  FolderKanban,
  HardDrive,
  Upload,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Copy,
  Send,
  Shield,
  Lock,
  ExternalLink,
  RefreshCw,
  Edit3,
  X,
  Database,
} from "lucide-react";

type TabId = "profile" | "smtp" | "users" | "projects" | "usage";

interface SettingsClientProps {
  initialUser: {
    id: string;
    name: string;
    email: string;
    role: string;
    avatarUrl: string | null;
    settings: Record<string, any>;
  };
}

interface WorldOption {
  id: string;
  name: string;
  pages: Array<{ id: string; title: string; isSecret: boolean }>;
  boards: Array<{ id: string; name: string }>;
}

interface ScopeDraft {
  enabled: boolean;
  shareRole: "viewer" | "editor";
  allowedSections: string[];
  restrictPages: boolean;
  allowedPageIds: string[];
  restrictBoards: boolean;
  allowedBoardIds: string[];
}

const ALL_SECTIONS = [
  { id: "wiki", label: "Wiki" },
  { id: "cards", label: "Cards" },
  { id: "board", label: "Boards" },
  { id: "maps", label: "Mapas" },
  { id: "timeline", label: "Timeline" },
];

export function SettingsClient({ initialUser }: SettingsClientProps) {
  const router = useRouter();
  const isAdmin = initialUser.role === "admin";
  const [activeTab, setActiveTab] = useState<TabId>("profile");

  // Estado global do usuário logado (atualizado ao editar avatar/nome)
  const [currentUser, setCurrentUser] = useState(initialUser);
  const [toast, setToast] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const notify = (type: "ok" | "err", text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 5000);
  };

  // =========================================================================
  // ABA 1: PREFERÊNCIAS DO USUÁRIO (AVATAR, NOME, SENHA)
  // =========================================================================
  const [profileName, setProfileName] = useState(initialUser.name);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(initialUser.avatarUrl);
  const [removeAvatar, setRemoveAvatar] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [savingPass, setSavingPass] = useState(false);

  const handleAvatarSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarFile(file);
    setRemoveAvatar(false);
    setAvatarPreview(URL.createObjectURL(file));
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const fd = new FormData();
      fd.append("name", profileName);
      if (removeAvatar) fd.append("removeAvatar", "true");
      if (avatarFile) fd.append("avatarFile", avatarFile);

      const res = await fetch("/api/user/profile", {
        method: "PUT",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao salvar perfil");

      setCurrentUser(data.user);
      setAvatarFile(null);
      setAvatarPreview(data.user.avatarUrl);
      notify("ok", "Perfil e avatar atualizados com sucesso!");
      router.refresh();
    } catch (err: any) {
      notify("err", err.message);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPass(true);
    try {
      const res = await fetch("/api/user/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao alterar senha");
      setCurrentPassword("");
      setNewPassword("");
      notify("ok", "Senha alterada com sucesso!");
    } catch (err: any) {
      notify("err", err.message);
    } finally {
      setSavingPass(false);
    }
  };

  // =========================================================================
  // ABA 2: SERVIDOR DE E-MAIL SMTP & PORTAL (ADMIN)
  // =========================================================================
  const [siteName, setSiteName] = useState("WorldBuild Hub");
  const [siteSubtitle, setSiteSubtitle] = useState("");
  const [allowRegistration, setAllowRegistration] = useState(false);
  const [smtpHost, setSmtpHost] = useState("");
  const [smtpPort, setSmtpPort] = useState(587);
  const [smtpSecure, setSmtpSecure] = useState(false);
  const [smtpUser, setSmtpUser] = useState("");
  const [smtpPassword, setSmtpPassword] = useState("");
  const [hasSmtpPassword, setHasSmtpPassword] = useState(false);
  const [smtpFromEmail, setSmtpFromEmail] = useState("");
  const [smtpFromName, setSmtpFromName] = useState("");
  const [savingSmtp, setSavingSmtp] = useState(false);
  const [testingSmtp, setTestingSmtp] = useState(false);

  const loadSmtpConfig = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const res = await fetch("/api/admin/smtp");
      if (!res.ok) return;
      const { config } = await res.json();
      setSiteName(config.siteName || "WorldBuild Hub");
      setSiteSubtitle(config.siteSubtitle || "");
      setAllowRegistration(Boolean(config.allowRegistration));
      setSmtpHost(config.smtpHost || "");
      setSmtpPort(config.smtpPort || 587);
      setSmtpSecure(Boolean(config.smtpSecure));
      setSmtpUser(config.smtpUser || "");
      setHasSmtpPassword(Boolean(config.hasSmtpPassword));
      setSmtpFromEmail(config.smtpFromEmail || "");
      setSmtpFromName(config.smtpFromName || "");
    } catch {}
  }, [isAdmin]);

  const handleSaveSmtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSmtp(true);
    try {
      const res = await fetch("/api/admin/smtp", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          siteName,
          siteSubtitle,
          allowRegistration,
          smtpHost,
          smtpPort,
          smtpSecure,
          smtpUser,
          ...(smtpPassword ? { smtpPassword } : {}),
          smtpFromEmail,
          smtpFromName,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Falha ao salvar SMTP");
      setHasSmtpPassword(Boolean(data.hasSmtpPassword));
      setSmtpPassword("");
      notify("ok", "Configurações de SMTP e da plataforma salvas!");
    } catch (err: any) {
      notify("err", err.message);
    } finally {
      setSavingSmtp(false);
    }
  };

  const handleTestSmtp = async () => {
    setTestingSmtp(true);
    try {
      const res = await fetch("/api/admin/smtp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          smtpHost,
          smtpPort,
          smtpSecure,
          smtpUser,
          smtpPassword: smtpPassword || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao testar SMTP");
      notify("ok", data.message || "Conexão SMTP validada!");
    } catch (err: any) {
      notify("err", err.message);
    } finally {
      setTestingSmtp(false);
    }
  };

  // =========================================================================
  // ABA 3: USUÁRIOS & CONVITES (ADMIN | DEFAULT | GUEST + ESCOPOS GRANULARES)
  // =========================================================================
  const [usersList, setUsersList] = useState<any[]>([]);
  const [invitesList, setInvitesList] = useState<any[]>([]);
  const [worldOptions, setWorldOptions] = useState<WorldOption[]>([]);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"default" | "admin" | "guest">("default");
  const [inviteScopes, setInviteScopes] = useState<Record<string, ScopeDraft>>({});
  const [sendingInvite, setSendingInvite] = useState(false);

  // Edição de usuário existente
  const [editingUser, setEditingUser] = useState<any | null>(null);
  const [editUserEmail, setEditUserEmail] = useState("");
  const [editUserName, setEditUserName] = useState("");
  const [editUserRole, setEditUserRole] = useState<"default" | "admin" | "guest">("default");
  const [editUserScopes, setEditUserScopes] = useState<Record<string, ScopeDraft>>({});

  const buildEmptyScopes = (worlds: WorldOption[]) => {
    const map: Record<string, ScopeDraft> = {};
    for (const w of worlds) {
      map[w.id] = {
        enabled: false,
        shareRole: "viewer",
        allowedSections: ["wiki", "cards", "board", "maps", "timeline"],
        restrictPages: false,
        allowedPageIds: [],
        restrictBoards: false,
        allowedBoardIds: [],
      };
    }
    return map;
  };

  const loadUsersAndInvites = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const res = await fetch("/api/admin/users");
      if (!res.ok) return;
      const data = await res.json();
      setUsersList(data.users || []);
      setInvitesList(data.invites || []);
      setWorldOptions(data.worlds || []);
      setInviteScopes((prev) =>
        Object.keys(prev).length > 0 ? prev : buildEmptyScopes(data.worlds || [])
      );
    } catch {}
  }, [isAdmin]);

  const serializeScopesPayload = (
    scopesMap: Record<string, ScopeDraft>,
    targetRole: string
  ) => {
    return Object.entries(scopesMap)
      .filter(([, draft]) => draft.enabled)
      .map(([worldId, draft]) => ({
        worldId,
        shareRole: targetRole === "guest" ? "viewer" : draft.shareRole,
        allowedSections: draft.allowedSections,
        allowedPageIds: draft.restrictPages ? draft.allowedPageIds : null,
        allowedBoardIds: draft.restrictBoards ? draft.allowedBoardIds : null,
      }));
  };

  const handleSendInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendingInvite(true);
    try {
      const projectScopes =
        inviteRole === "admin" ? [] : serializeScopesPayload(inviteScopes, inviteRole);

      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: inviteEmail,
          role: inviteRole,
          projectScopes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao criar convite");

      setInviteEmail("");
      setInviteScopes(buildEmptyScopes(worldOptions));
      await loadUsersAndInvites();

      if (data.emailSent) {
        notify("ok", `Convite disparado por e-mail para ${data.invite.email}!`);
      } else {
        notify(
          "err",
          data.emailWarning ||
            "Convite criado! Copie o link abaixo na lista de pendentes ou configure o SMTP."
        );
      }
    } catch (err: any) {
      notify("err", err.message);
    } finally {
      setSendingInvite(false);
    }
  };

  const openEditUserModal = (u: any) => {
    setEditingUser(u);
    setEditUserEmail(u.email);
    setEditUserName(u.name);
    setEditUserRole(u.role);
    const scopes = buildEmptyScopes(worldOptions);
    for (const sh of u.sharedWorlds || []) {
      if (!scopes[sh.worldId]) continue;
      let parsed: any = {};
      try {
        parsed = sh.permissionsJson ? JSON.parse(sh.permissionsJson) : {};
      } catch {}
      scopes[sh.worldId] = {
        enabled: true,
        shareRole: sh.role === "viewer" ? "viewer" : "editor",
        allowedSections: Array.isArray(parsed.allowedSections)
          ? parsed.allowedSections
          : ["wiki", "cards", "board", "maps", "timeline"],
        restrictPages: Array.isArray(parsed.allowedPageIds) && parsed.allowedPageIds.length > 0,
        allowedPageIds: Array.isArray(parsed.allowedPageIds) ? parsed.allowedPageIds : [],
        restrictBoards: Array.isArray(parsed.allowedBoardIds) && parsed.allowedBoardIds.length > 0,
        allowedBoardIds: Array.isArray(parsed.allowedBoardIds) ? parsed.allowedBoardIds : [],
      };
    }
    setEditUserScopes(scopes);
  };

  const handleSaveUserEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    try {
      const res = await fetch("/api/admin/users", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: editingUser.id,
          name: editUserName,
          email: editUserEmail,
          role: editUserRole,
          projectScopes:
            editUserRole === "admin"
              ? undefined
              : serializeScopesPayload(editUserScopes, editUserRole),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao atualizar usuário");
      setEditingUser(null);
      await loadUsersAndInvites();
      notify("ok", "Usuário e permissões atualizados!");
    } catch (err: any) {
      notify("err", err.message);
    }
  };

  const handleDeleteUserOrInvite = async (query: string, confirmMsg: string) => {
    if (!confirm(confirmMsg)) return;
    try {
      const res = await fetch(`/api/admin/users?${query}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao remover");
      await loadUsersAndInvites();
      notify("ok", "Registro removido com sucesso.");
    } catch (err: any) {
      notify("err", err.message);
    }
  };

  // =========================================================================
  // ABA 4: TODOS OS PROJETOS DA PLATAFORMA (DONO, DATA, ESPAÇO EM BYTES/KB/MB/GB)
  // =========================================================================
  const [adminProjects, setAdminProjects] = useState<any[]>([]);
  const [loadingProjects, setLoadingProjects] = useState(false);
  const [editingProj, setEditingProj] = useState<any | null>(null);
  const [editProjName, setEditProjName] = useState("");
  const [editProjOwnerId, setEditProjOwnerId] = useState("");

  const loadAdminProjects = useCallback(async () => {
    if (!isAdmin) return;
    setLoadingProjects(true);
    try {
      const res = await fetch("/api/admin/projects");
      if (!res.ok) return;
      const data = await res.json();
      setAdminProjects(data.projects || []);
    } finally {
      setLoadingProjects(false);
    }
  }, [isAdmin]);

  const handleSaveAdminProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProj) return;
    try {
      const res = await fetch("/api/admin/projects", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: editingProj.id,
          name: editProjName,
          ownerId: editProjOwnerId,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao atualizar projeto");
      setEditingProj(null);
      await loadAdminProjects();
      notify("ok", "Projeto atualizado com sucesso!");
    } catch (err: any) {
      notify("err", err.message);
    }
  };

  const handleDeleteAdminProject = async (projectId: string, name: string) => {
    if (
      !confirm(
        `Tem certeza que deseja excluir permanentemente o projeto "${name}" e todas as suas mídias?`
      )
    ) {
      return;
    }
    try {
      const res = await fetch(`/api/admin/projects?projectId=${projectId}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao excluir projeto");
      await loadAdminProjects();
      notify("ok", `Projeto "${name}" excluído.`);
    } catch (err: any) {
      notify("err", err.message);
    }
  };

  // =========================================================================
  // ABA 5: USO DO SERVIDOR & RESET DO BANCO DE DADOS (ADMIN)
  // =========================================================================
  const [usageData, setUsageData] = useState<any | null>(null);
  const [loadingUsage, setLoadingUsage] = useState(false);
  const [resetPhrase, setResetPhrase] = useState("");
  const [resetPassword, setResetPassword] = useState("");
  const [resetRemoveUsers, setResetRemoveUsers] = useState(false);
  const [resettingDb, setResettingDb] = useState(false);

  const loadServerUsage = useCallback(async () => {
    if (!isAdmin) return;
    setLoadingUsage(true);
    try {
      const res = await fetch("/api/admin/server-usage");
      if (!res.ok) return;
      const data = await res.json();
      setUsageData(data);
    } finally {
      setLoadingUsage(false);
    }
  }, [isAdmin]);

  const handleResetDatabase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !confirm(
        "ATENÇÃO: Esta ação apagará todos os projetos, páginas, cards e mídias (um backup JSON será salvo antes). Deseja prosseguir?"
      )
    ) {
      return;
    }
    setResettingDb(true);
    try {
      const res = await fetch("/api/admin/reset-db", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          confirmPhrase: resetPhrase,
          adminPassword: resetPassword,
          removeOtherUsers: resetRemoveUsers,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Falha ao resetar banco");
      setResetPhrase("");
      setResetPassword("");
      await loadServerUsage();
      await loadAdminProjects();
      notify("ok", `${data.message} (${data.backupSavedAt})`);
    } catch (err: any) {
      notify("err", err.message);
    } finally {
      setResettingDb(false);
    }
  };

  // Carrega dados da aba ativa sob demanda
  useEffect(() => {
    if (!isAdmin) return;
    if (activeTab === "smtp") loadSmtpConfig();
    if (activeTab === "users") loadUsersAndInvites();
    if (activeTab === "projects") {
      loadAdminProjects();
      loadUsersAndInvites();
    }
    if (activeTab === "usage") loadServerUsage();
  }, [activeTab, isAdmin, loadSmtpConfig, loadUsersAndInvites, loadAdminProjects, loadServerUsage]);

  const renderScopesSelector = (
    scopesMap: Record<string, ScopeDraft>,
    setScopesMap: React.Dispatch<React.SetStateAction<Record<string, ScopeDraft>>>,
    targetRole: "admin" | "default" | "guest"
  ) => {
    if (targetRole === "admin") return null;
    if (worldOptions.length === 0) {
      return (
        <p className="text-xs text-slate-500 italic">
          Nenhum projeto criado ainda na plataforma para pré-compartilhar.
        </p>
      );
    }

    return (
      <div className="space-y-2.5">
        <div className="text-xs font-semibold text-slate-300">
          Projetos Compartilhados & Escopos Permitidos{" "}
          {targetRole === "guest" && (
            <span className="text-sky-400 font-normal">
              (Convidados só visualizam os projetos, seções, artigos e boards marcados abaixo)
            </span>
          )}
        </div>

        {worldOptions.map((w) => {
          const draft = scopesMap[w.id] || {
            enabled: false,
            shareRole: "viewer",
            allowedSections: ["wiki", "cards", "board", "maps", "timeline"],
            restrictPages: false,
            allowedPageIds: [],
            restrictBoards: false,
            allowedBoardIds: [],
          };

          const updateDraft = (patch: Partial<ScopeDraft>) => {
            setScopesMap((prev) => ({
              ...prev,
              [w.id]: { ...draft, ...patch },
            }));
          };

          return (
            <div
              key={w.id}
              className={`rounded-xl border p-3 transition ${
                draft.enabled
                  ? "border-amber-500/40 bg-[#161a26]"
                  : "border-slate-800 bg-[#12151e]/60"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.enabled}
                    onChange={(e) => updateDraft({ enabled: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-600 bg-slate-900 text-amber-500"
                  />
                  <span className="text-xs font-bold text-white">{w.name}</span>
                </label>

                {draft.enabled && targetRole === "default" && (
                  <select
                    value={draft.shareRole}
                    onChange={(e) =>
                      updateDraft({ shareRole: e.target.value as "viewer" | "editor" })
                    }
                    className="px-2 py-1 rounded bg-[#0d0f14] border border-slate-700 text-[11px] text-slate-200"
                  >
                    <option value="editor">Pode Editar Projeto</option>
                    <option value="viewer">Apenas Leitura</option>
                  </select>
                )}
              </div>

              {draft.enabled && (
                <div className="mt-3 pt-2.5 border-t border-slate-800 space-y-3">
                  {/* Seções permitidas */}
                  <div>
                    <span className="text-[11px] text-slate-400 block mb-1.5">
                      Seções liberadas neste projeto:
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {ALL_SECTIONS.map((sec) => {
                        const checked = draft.allowedSections.includes(sec.id);
                        return (
                          <label
                            key={sec.id}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] cursor-pointer ${
                              checked
                                ? "border-amber-500/40 bg-amber-500/10 text-amber-200 font-semibold"
                                : "border-slate-800 bg-[#0d0f14] text-slate-400"
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                const next = e.target.checked
                                  ? [...draft.allowedSections, sec.id]
                                  : draft.allowedSections.filter((s) => s !== sec.id);
                                updateDraft({ allowedSections: next });
                              }}
                              className="h-3 w-3"
                            />
                            {sec.label}
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  {/* Restrição específica de páginas da Wiki */}
                  {draft.allowedSections.includes("wiki") && w.pages.length > 0 && (
                    <div>
                      <label className="inline-flex items-center gap-2 text-[11px] text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={draft.restrictPages}
                          onChange={(e) => updateDraft({ restrictPages: e.target.checked })}
                          className="h-3.5 w-3.5"
                        />
                        Restringir apenas a artigos específicos da Wiki
                      </label>
                      {draft.restrictPages && (
                        <div className="mt-1.5 grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-32 overflow-y-auto p-2 rounded-lg bg-[#0d0f14] border border-slate-800">
                          {w.pages
                            .filter((p) => !p.isSecret)
                            .map((p) => (
                              <label
                                key={p.id}
                                className="flex items-center gap-1.5 text-[11px] text-slate-300 truncate cursor-pointer"
                              >
                                <input
                                  type="checkbox"
                                  checked={draft.allowedPageIds.includes(p.id)}
                                  onChange={(e) => {
                                    const next = e.target.checked
                                      ? [...draft.allowedPageIds, p.id]
                                      : draft.allowedPageIds.filter((id) => id !== p.id);
                                    updateDraft({ allowedPageIds: next });
                                  }}
                                  className="h-3 w-3"
                                />
                                <span className="truncate">{p.title}</span>
                              </label>
                            ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Restrição específica de Boards */}
                  {draft.allowedSections.includes("board") && w.boards.length > 0 && (
                    <div>
                      <label className="inline-flex items-center gap-2 text-[11px] text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={draft.restrictBoards}
                          onChange={(e) => updateDraft({ restrictBoards: e.target.checked })}
                          className="h-3.5 w-3.5"
                        />
                        Restringir apenas a Boards específicos
                      </label>
                      {draft.restrictBoards && (
                        <div className="mt-1.5 flex flex-wrap gap-2 p-2 rounded-lg bg-[#0d0f14] border border-slate-800">
                          {w.boards.map((b) => (
                            <label
                              key={b.id}
                              className="flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer"
                            >
                              <input
                                type="checkbox"
                                checked={draft.allowedBoardIds.includes(b.id)}
                                onChange={(e) => {
                                  const next = e.target.checked
                                    ? [...draft.allowedBoardIds, b.id]
                                    : draft.allowedBoardIds.filter((id) => id !== b.id);
                                  updateDraft({ allowedBoardIds: next });
                                }}
                                className="h-3 w-3"
                              />
                              <span>{b.name}</span>
                            </label>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="min-h-screen w-screen bg-[#090b10] flex flex-col">
      <ProjectHeader user={currentUser} />

      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2 px-4 py-3 rounded-xl border text-xs font-semibold shadow-2xl ${
            toast.type === "ok"
              ? "bg-emerald-950/90 border-emerald-500/40 text-emerald-200"
              : "bg-rose-950/90 border-rose-500/40 text-rose-200"
          }`}
        >
          {toast.type === "ok" ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
          ) : (
            <AlertTriangle className="h-4 w-4 text-rose-400 shrink-0" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      <main className="flex-1 max-w-7xl mx-auto w-full px-6 py-8">
        <div className="mb-6 pb-4 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-white tracking-tight">
              {isAdmin ? "Configurações & Administração da Plataforma" : "Preferências da Conta"}
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              Gerencie seu perfil, avatar{isAdmin ? ", servidor SMTP, convites de usuários, projetos e recursos do servidor" : " e segurança de acesso"}.
            </p>
          </div>
          <Link
            href="/"
            className="text-xs font-semibold text-amber-400 hover:text-amber-300 transition"
          >
            ← Voltar aos Projetos
          </Link>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Menu Lateral de Abas */}
          <aside className="lg:col-span-3 space-y-1.5">
            <button
              onClick={() => setActiveTab("profile")}
              className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-bold transition ${
                activeTab === "profile"
                  ? "bg-amber-500/15 text-amber-300 border border-amber-500/40"
                  : "text-slate-300 hover:bg-slate-800/60 border border-transparent"
              }`}
            >
              <User className="h-4 w-4 text-amber-400" />
              Preferências & Avatar
            </button>

            {isAdmin && (
              <>
                <div className="pt-3 pb-1 px-2 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Administração da Plataforma
                </div>

                <button
                  onClick={() => setActiveTab("smtp")}
                  className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-bold transition ${
                    activeTab === "smtp"
                      ? "bg-amber-500/15 text-amber-300 border border-amber-500/40"
                      : "text-slate-300 hover:bg-slate-800/60 border border-transparent"
                  }`}
                >
                  <Mail className="h-4 w-4 text-sky-400" />
                  Servidor de E-mail (SMTP)
                </button>

                <button
                  onClick={() => setActiveTab("users")}
                  className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-bold transition ${
                    activeTab === "users"
                      ? "bg-amber-500/15 text-amber-300 border border-amber-500/40"
                      : "text-slate-300 hover:bg-slate-800/60 border border-transparent"
                  }`}
                >
                  <Users className="h-4 w-4 text-emerald-400" />
                  Usuários & Convites
                </button>

                <button
                  onClick={() => setActiveTab("projects")}
                  className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-bold transition ${
                    activeTab === "projects"
                      ? "bg-amber-500/15 text-amber-300 border border-amber-500/40"
                      : "text-slate-300 hover:bg-slate-800/60 border border-transparent"
                  }`}
                >
                  <FolderKanban className="h-4 w-4 text-purple-400" />
                  Gerenciar Todos Projetos
                </button>

                <button
                  onClick={() => setActiveTab("usage")}
                  className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-bold transition ${
                    activeTab === "usage"
                      ? "bg-amber-500/15 text-amber-300 border border-amber-500/40"
                      : "text-slate-300 hover:bg-slate-800/60 border border-transparent"
                  }`}
                >
                  <HardDrive className="h-4 w-4 text-rose-400" />
                  Uso do Servidor & Banco
                </button>
              </>
            )}
          </aside>

          {/* Conteúdo da Aba Selecionada */}
          <section className="lg:col-span-9 space-y-6">
            {/* =============================================================== */}
            {/* ABA 1: PREFERÊNCIAS DO USUÁRIO (AVATAR, NOME, SENHA)            */}
            {/* =============================================================== */}
            {activeTab === "profile" && (
              <div className="space-y-6">
                <form
                  onSubmit={handleSaveProfile}
                  className="rounded-2xl border border-slate-800 bg-[#12151e] p-6 space-y-5"
                >
                  <h2 className="text-base font-bold text-white flex items-center gap-2">
                    <User className="h-4 w-4 text-amber-400" />
                    Identidade, Nome & Avatar
                  </h2>

                  <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
                    {avatarPreview ? (
                      <img
                        src={avatarPreview}
                        alt={profileName}
                        className="h-20 w-20 rounded-full object-cover border-2 border-amber-500/50 shadow-lg"
                      />
                    ) : (
                      <div className="h-20 w-20 rounded-full bg-gradient-to-tr from-amber-600 to-amber-400 text-black font-extrabold text-2xl flex items-center justify-center shadow-lg">
                        {profileName.slice(0, 2).toUpperCase()}
                      </div>
                    )}

                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white cursor-pointer transition">
                          <Upload className="h-3.5 w-3.5 text-amber-400" />
                          Enviar Foto de Avatar
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleAvatarSelect}
                            className="hidden"
                          />
                        </label>

                        {avatarPreview && (
                          <button
                            type="button"
                            onClick={() => {
                              setAvatarFile(null);
                              setAvatarPreview(null);
                              setRemoveAvatar(true);
                            }}
                            className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-rose-950/40 hover:bg-rose-900/50 border border-rose-500/30 text-xs font-semibold text-rose-300 transition"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Remover
                          </button>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-400">
                        PNG, JPG, WebP ou GIF até 5 MB. Salvo no armazenamento persistente do servidor.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                    <div>
                      <label className="text-xs font-semibold text-slate-300 block mb-1">
                        Seu Nome de Exibição
                      </label>
                      <input
                        type="text"
                        required
                        minLength={2}
                        value={profileName}
                        onChange={(e) => setProfileName(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg bg-[#181c28] border border-slate-700 text-sm text-white outline-none focus:border-amber-500"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-300 block mb-1">
                        E-mail da Conta ({currentUser.role.toUpperCase()})
                      </label>
                      <input
                        type="email"
                        disabled
                        value={currentUser.email}
                        className="w-full px-3 py-2 rounded-lg bg-[#0d0f14] border border-slate-800 text-sm text-slate-400 cursor-not-allowed"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={savingProfile}
                      className="px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-black text-xs font-bold transition disabled:opacity-50"
                    >
                      {savingProfile ? "Salvando..." : "Salvar Preferências"}
                    </button>
                  </div>
                </form>

                <form
                  onSubmit={handleChangePassword}
                  className="rounded-2xl border border-slate-800 bg-[#12151e] p-6 space-y-4"
                >
                  <h2 className="text-base font-bold text-white flex items-center gap-2">
                    <Lock className="h-4 w-4 text-amber-400" />
                    Alterar Senha de Acesso
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-semibold text-slate-300 block mb-1">
                        Senha Atual
                      </label>
                      <input
                        type="password"
                        required
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg bg-[#181c28] border border-slate-700 text-sm text-white outline-none focus:border-amber-500"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-300 block mb-1">
                        Nova Senha (mín. 8 caracteres)
                      </label>
                      <input
                        type="password"
                        required
                        minLength={8}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg bg-[#181c28] border border-slate-700 text-sm text-white outline-none focus:border-amber-500"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={savingPass}
                      className="px-5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold transition disabled:opacity-50"
                    >
                      {savingPass ? "Atualizando..." : "Atualizar Senha"}
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* =============================================================== */}
            {/* ABA 2: SERVIDOR DE E-MAIL SMTP & PORTAL                         */}
            {/* =============================================================== */}
            {activeTab === "smtp" && isAdmin && (
              <form
                onSubmit={handleSaveSmtp}
                className="rounded-2xl border border-slate-800 bg-[#12151e] p-6 space-y-5"
              >
                <div>
                  <h2 className="text-base font-bold text-white flex items-center gap-2">
                    <Server className="h-4 w-4 text-sky-400" />
                    Servidor de E-mail (SMTP) & Configurações do Portal
                  </h2>
                  <p className="text-xs text-slate-400 mt-1">
                    Configure as credenciais SMTP para disparo automático de convites de novos usuários.
                    A senha é armazenada criptografada com AES-256-GCM no banco de dados.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="sm:col-span-2">
                    <label className="text-xs font-semibold text-slate-300 block mb-1">
                      Servidor SMTP (Host)
                    </label>
                    <input
                      type="text"
                      value={smtpHost}
                      onChange={(e) => setSmtpHost(e.target.value)}
                      placeholder="Ex: smtp.hostinger.com"
                      className="w-full px-3 py-2 rounded-lg bg-[#181c28] border border-slate-700 text-sm text-white outline-none focus:border-amber-500"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-300 block mb-1">
                      Porta SMTP
                    </label>
                    <input
                      type="number"
                      value={smtpPort}
                      onChange={(e) => {
                        const p = Number(e.target.value);
                        setSmtpPort(p);
                        if (p === 465) setSmtpSecure(true);
                        if (p === 587) setSmtpSecure(false);
                      }}
                      className="w-full px-3 py-2 rounded-lg bg-[#181c28] border border-slate-700 text-sm text-white outline-none focus:border-amber-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-semibold text-slate-300 block mb-1">
                      Usuário SMTP
                    </label>
                    <input
                      type="text"
                      value={smtpUser}
                      onChange={(e) => setSmtpUser(e.target.value)}
                      placeholder="contato@anace.dev"
                      className="w-full px-3 py-2 rounded-lg bg-[#181c28] border border-slate-700 text-sm text-white outline-none focus:border-amber-500"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-300 block mb-1">
                      Senha SMTP{" "}
                      {hasSmtpPassword && (
                        <span className="text-emerald-400 font-normal">
                          (Já configurada — deixe em branco para manter)
                        </span>
                      )}
                    </label>
                    <input
                      type="password"
                      value={smtpPassword}
                      onChange={(e) => setSmtpPassword(e.target.value)}
                      placeholder={hasSmtpPassword ? "••••••••••••" : "Digite a senha do e-mail"}
                      className="w-full px-3 py-2 rounded-lg bg-[#181c28] border border-slate-700 text-sm text-white outline-none focus:border-amber-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-semibold text-slate-300 block mb-1">
                      E-mail Remetente (From)
                    </label>
                    <input
                      type="email"
                      value={smtpFromEmail}
                      onChange={(e) => setSmtpFromEmail(e.target.value)}
                      placeholder="contato@anace.dev"
                      className="w-full px-3 py-2 rounded-lg bg-[#181c28] border border-slate-700 text-sm text-white outline-none focus:border-amber-500"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-300 block mb-1">
                      Nome do Remetente
                    </label>
                    <input
                      type="text"
                      value={smtpFromName}
                      onChange={(e) => setSmtpFromName(e.target.value)}
                      placeholder="WorldBuild Hub"
                      className="w-full px-3 py-2 rounded-lg bg-[#181c28] border border-slate-700 text-sm text-white outline-none focus:border-amber-500"
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={smtpSecure}
                    onChange={(e) => setSmtpSecure(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-600 bg-slate-900 text-amber-500"
                  />
                  <span className="text-xs text-slate-300">
                    Conexão SSL/TLS implícita (ative para porta 465; desmarque para STARTTLS na porta 587)
                  </span>
                </label>

                <div className="pt-4 border-t border-slate-800 space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-amber-400">
                    Política Geral do Portal
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-semibold text-slate-300 block mb-1">
                        Nome do Portal
                      </label>
                      <input
                        type="text"
                        value={siteName}
                        onChange={(e) => setSiteName(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg bg-[#181c28] border border-slate-700 text-sm text-white outline-none focus:border-amber-500"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-300 block mb-1">
                        Subtítulo na Tela de Login
                      </label>
                      <input
                        type="text"
                        value={siteSubtitle}
                        onChange={(e) => setSiteSubtitle(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg bg-[#181c28] border border-slate-700 text-sm text-white outline-none focus:border-amber-500"
                      />
                    </div>
                  </div>

                  <label className="flex items-center gap-2 cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={allowRegistration}
                      onChange={(e) => setAllowRegistration(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-600 bg-slate-900 text-amber-500"
                    />
                    <span className="text-xs text-slate-300">
                      Permitir auto-cadastro aberto na página de login (além dos convites por e-mail)
                    </span>
                  </label>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={handleTestSmtp}
                    disabled={testingSmtp}
                    className="px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-sky-300 transition disabled:opacity-50"
                  >
                    {testingSmtp ? "Testando conexão..." : "Testar Conexão SMTP"}
                  </button>
                  <button
                    type="submit"
                    disabled={savingSmtp}
                    className="px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-black text-xs font-bold transition disabled:opacity-50"
                  >
                    {savingSmtp ? "Salvando..." : "Salvar Configurações"}
                  </button>
                </div>
              </form>
            )}

            {/* =============================================================== */}
            {/* ABA 3: CONVIDAR & GERENCIAR USUÁRIOS (ADMIN | DEFAULT | GUEST)  */}
            {/* =============================================================== */}
            {activeTab === "users" && isAdmin && (
              <div className="space-y-6">
                {/* Formulário de Novo Convite */}
                <form
                  onSubmit={handleSendInvite}
                  className="rounded-2xl border border-slate-800 bg-[#12151e] p-6 space-y-5"
                >
                  <div>
                    <h2 className="text-base font-bold text-white flex items-center gap-2">
                      <Send className="h-4 w-4 text-emerald-400" />
                      Convidar Novo Usuário por E-mail
                    </h2>
                    <p className="text-xs text-slate-400 mt-1">
                      Um e-mail será disparado via SMTP com link exclusivo para o convidado cadastrar o nome e a senha.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-semibold text-slate-300 block mb-1">
                        E-mail do Convidado *
                      </label>
                      <input
                        type="email"
                        required
                        value={inviteEmail}
                        onChange={(e) => setInviteEmail(e.target.value)}
                        placeholder="usuario@dominio.com"
                        className="w-full px-3 py-2 rounded-lg bg-[#181c28] border border-slate-700 text-sm text-white outline-none focus:border-amber-500"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-300 block mb-1">
                        Tipo de Conta (Perfil) *
                      </label>
                      <select
                        value={inviteRole}
                        onChange={(e) =>
                          setInviteRole(e.target.value as "default" | "admin" | "guest")
                        }
                        className="w-full px-3 py-2 rounded-lg bg-[#181c28] border border-slate-700 text-sm text-white outline-none focus:border-amber-500"
                      >
                        <option value="default">
                          Default — Cria/gerencia seus projetos e acessa compartilhados
                        </option>
                        <option value="guest">
                          Guest — Somente visualiza projetos, seções, artigos e boards permitidos
                        </option>
                        <option value="admin">
                          Admin — Acesso total às configurações, SMTP, projetos, banco e usuários
                        </option>
                      </select>
                    </div>
                  </div>

                  {renderScopesSelector(inviteScopes, setInviteScopes, inviteRole)}

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={sendingInvite}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-black text-xs font-bold transition disabled:opacity-50"
                    >
                      <Send className="h-3.5 w-3.5" />
                      {sendingInvite ? "Enviando Convite..." : "Disparar Convite por E-mail"}
                    </button>
                  </div>
                </form>

                {/* Convites Pendentes */}
                {invitesList.length > 0 && (
                  <div className="rounded-2xl border border-slate-800 bg-[#12151e] p-6 space-y-3">
                    <h3 className="text-sm font-bold text-white">
                      Convites Pendentes ({invitesList.length})
                    </h3>
                    <div className="space-y-2">
                      {invitesList.map((inv) => (
                        <div
                          key={inv.id}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl bg-[#181c28] border border-slate-800"
                        >
                          <div>
                            <div className="text-xs font-bold text-white flex items-center gap-2">
                              {inv.email}
                              <span className="text-[10px] uppercase px-2 py-0.5 rounded bg-amber-500/15 text-amber-300">
                                {inv.role}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-400">
                              Expira em {new Date(inv.expiresAt).toLocaleDateString("pt-BR")}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard.writeText(inv.inviteUrl);
                                notify("ok", "Link de convite copiado para a área de transferência!");
                              }}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-semibold text-slate-200"
                            >
                              <Copy className="h-3 w-3" />
                              Copiar Link
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleDeleteUserOrInvite(
                                  `inviteId=${inv.id}`,
                                  `Cancelar convite enviado para ${inv.email}?`
                                )
                              }
                              className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-950/40"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Usuários Cadastrados */}
                <div className="rounded-2xl border border-slate-800 bg-[#12151e] p-6 space-y-4">
                  <h3 className="text-sm font-bold text-white">
                    Usuários Ativos ({usersList.length})
                  </h3>
                  <div className="space-y-2.5">
                    {usersList.map((u) => (
                      <div
                        key={u.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-[#181c28] border border-slate-800"
                      >
                        <div className="flex items-center gap-3">
                          {u.avatarUrl ? (
                            <img
                              src={u.avatarUrl}
                              alt={u.name}
                              className="h-9 w-9 rounded-full object-cover border border-slate-700"
                            />
                          ) : (
                            <div className="h-9 w-9 rounded-full bg-slate-800 text-amber-300 font-bold text-xs flex items-center justify-center">
                              {u.name.slice(0, 2).toUpperCase()}
                            </div>
                          )}
                          <div>
                            <div className="text-xs font-bold text-white flex items-center gap-2">
                              {u.name}
                              <span
                                className={`text-[10px] uppercase px-2 py-0.5 rounded border ${
                                  u.role === "admin"
                                    ? "bg-amber-500/15 text-amber-300 border-amber-500/30"
                                    : u.role === "guest"
                                    ? "bg-sky-500/15 text-sky-300 border-sky-500/30"
                                    : "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                                }`}
                              >
                                {u.role}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-400">
                              {u.email} • {u._count?.worlds ?? 0} projetos próprios •{" "}
                              {u._count?.sharedWorlds ?? 0} compartilhados
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditUserModal(u)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-semibold text-slate-200"
                          >
                            <Edit3 className="h-3 w-3 text-amber-400" />
                            Editar E-mail / Perfil / Acessos
                          </button>
                          {u.id !== currentUser.id && (
                            <button
                              type="button"
                              onClick={() =>
                                handleDeleteUserOrInvite(
                                  `userId=${u.id}`,
                                  `Remover permanentemente o usuário ${u.name} (${u.email})?`
                                )
                              }
                              className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-950/40"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* =============================================================== */}
            {/* ABA 4: GERENCIAR TODOS OS PROJETOS (DONO, DATA, BYTES/KB/MB/GB) */}
            {/* =============================================================== */}
            {activeTab === "projects" && isAdmin && (
              <div className="rounded-2xl border border-slate-800 bg-[#12151e] p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-bold text-white flex items-center gap-2">
                      <FolderKanban className="h-4 w-4 text-purple-400" />
                      Todos os Projetos da Plataforma ({adminProjects.length})
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Visão global com proprietário, data de criação e consumo exato de armazenamento (mídias + registros).
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={loadAdminProjects}
                    className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
                    title="Atualizar lista"
                  >
                    <RefreshCw className={`h-4 w-4 ${loadingProjects ? "animate-spin" : ""}`} />
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-800 text-[11px] uppercase text-slate-400">
                        <th className="py-2.5 pr-3">Projeto</th>
                        <th className="py-2.5 px-3">Dono / Criador</th>
                        <th className="py-2.5 px-3">Criado em</th>
                        <th className="py-2.5 px-3">Espaço Consumido</th>
                        <th className="py-2.5 pl-3 text-right">Ações</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70 text-xs">
                      {adminProjects.map((proj) => (
                        <tr key={proj.id} className="hover:bg-slate-900/40">
                          <td className="py-3 pr-3">
                            <div className="font-bold text-white">{proj.name}</div>
                            <div className="text-[11px] text-slate-400">
                              {proj.counts.pages} artigos • {proj.counts.cards} cards •{" "}
                              {proj.counts.boards} boards • {proj.counts.media} mídias
                            </div>
                          </td>
                          <td className="py-3 px-3">
                            <div className="font-semibold text-slate-200">{proj.owner.name}</div>
                            <div className="text-[11px] text-slate-400">{proj.owner.email}</div>
                          </td>
                          <td className="py-3 px-3 text-slate-300 whitespace-nowrap">
                            {new Date(proj.createdAt).toLocaleDateString("pt-BR", {
                              day: "2-digit",
                              month: "2-digit",
                              year: "numeric",
                            })}
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <div className="font-mono font-bold text-amber-300">
                              {proj.storage.formattedTotal}
                            </div>
                            <div className="text-[10px] text-slate-500 font-mono">
                              {proj.storage.totalBytes.toLocaleString("pt-BR")} bytes (Mídia:{" "}
                              {proj.storage.formattedMedia} | DB: {proj.storage.formattedDb})
                            </div>
                          </td>
                          <td className="py-3 pl-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <Link
                                href={`/project/${proj.id}/wiki`}
                                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-sky-300"
                                title="Abrir Projeto"
                              >
                                <ExternalLink className="h-3.5 w-3.5" />
                              </Link>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingProj(proj);
                                  setEditProjName(proj.name);
                                  setEditProjOwnerId(proj.owner.id);
                                }}
                                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300"
                                title="Editar / Transferir Dono"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteAdminProject(proj.id, proj.name)}
                                className="p-1.5 rounded-lg bg-rose-950/40 hover:bg-rose-900/60 text-rose-400"
                                title="Excluir Projeto"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                      {adminProjects.length === 0 && !loadingProjects && (
                        <tr>
                          <td colSpan={5} className="py-8 text-center text-slate-500">
                            Nenhum projeto cadastrado no momento.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* =============================================================== */}
            {/* ABA 5: USO DO SERVIDOR & RESET DO BANCO DE DADOS                */}
            {/* =============================================================== */}
            {activeTab === "usage" && isAdmin && (
              <div className="space-y-6">
                <div className="rounded-2xl border border-slate-800 bg-[#12151e] p-6 space-y-5">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-base font-bold text-white flex items-center gap-2">
                        <HardDrive className="h-4 w-4 text-emerald-400" />
                        Consumo de Recursos do Servidor & Banco MySQL
                      </h2>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Monitoramento em tempo real do armazenamento persistente, tabelas MySQL, memória e usuários.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={loadServerUsage}
                      className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
                    >
                      <RefreshCw className={`h-4 w-4 ${loadingUsage ? "animate-spin" : ""}`} />
                    </button>
                  </div>

                  {usageData && (
                    <>
                      {/* Cards de Resumo */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                        <div className="p-4 rounded-xl bg-[#181c28] border border-slate-800">
                          <div className="text-[11px] text-slate-400">Total Consumido</div>
                          <div className="text-xl font-extrabold text-amber-300 font-mono mt-1">
                            {usageData.storage.formattedTotal}
                          </div>
                          <div className="text-[10px] text-slate-500 font-mono mt-0.5">
                            {usageData.storage.totalBytes.toLocaleString("pt-BR")} bytes
                          </div>
                        </div>

                        <div className="p-4 rounded-xl bg-[#181c28] border border-slate-800">
                          <div className="text-[11px] text-slate-400">Armazenamento de Mídias</div>
                          <div className="text-xl font-extrabold text-sky-300 font-mono mt-1">
                            {usageData.storage.uploads.formatted}
                          </div>
                          <div className="text-[10px] text-slate-500 mt-0.5">
                            {usageData.storage.uploads.fileCount} arquivo(s) + Backups:{" "}
                            {usageData.storage.backups.formatted}
                          </div>
                        </div>

                        <div className="p-4 rounded-xl bg-[#181c28] border border-slate-800">
                          <div className="text-[11px] text-slate-400">Banco de Dados MySQL</div>
                          <div className="text-xl font-extrabold text-emerald-300 font-mono mt-1">
                            {usageData.storage.database.formatted}
                          </div>
                          <div className="text-[10px] text-slate-500 mt-0.5">
                            {usageData.entities.projects} projetos • {usageData.entities.wikiPages}{" "}
                            páginas • {usageData.entities.cards} cards
                          </div>
                        </div>

                        <div className="p-4 rounded-xl bg-[#181c28] border border-slate-800">
                          <div className="text-[11px] text-slate-400">Usuários da Plataforma</div>
                          <div className="text-xl font-extrabold text-purple-300 font-mono mt-1">
                            {usageData.users.total}
                          </div>
                          <div className="text-[10px] text-slate-500 mt-0.5">
                            {usageData.users.admins} admin • {usageData.users.defaults} default •{" "}
                            {usageData.users.guests} guest ({usageData.users.pendingInvites} convites)
                          </div>
                        </div>
                      </div>

                      {/* Detalhamento de Runtime e Tabelas MySQL */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="p-4 rounded-xl bg-[#181c28] border border-slate-800 space-y-2">
                          <div className="text-xs font-bold text-white flex items-center gap-1.5">
                            <Database className="h-3.5 w-3.5 text-emerald-400" />
                            Principais Tabelas MySQL
                          </div>
                          <div className="max-h-44 overflow-y-auto space-y-1 pr-1">
                            {usageData.storage.database.tables.map((t: any) => (
                              <div
                                key={t.name}
                                className="flex items-center justify-between text-[11px] py-1 border-b border-slate-800/60"
                              >
                                <span className="font-mono text-slate-300">{t.name}</span>
                                <span className="font-mono text-slate-400">
                                  {t.formatted} ({t.rows} linhas)
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="p-4 rounded-xl bg-[#181c28] border border-slate-800 space-y-2 text-xs">
                          <div className="font-bold text-white flex items-center gap-1.5">
                            <Shield className="h-3.5 w-3.5 text-sky-400" />
                            Ambiente Node.js & Diretórios Persistentes
                          </div>
                          <div className="text-[11px] text-slate-300 space-y-1.5">
                            <div>
                              <span className="text-slate-500">Runtime:</span>{" "}
                              {usageData.runtime.nodeVersion} ({usageData.runtime.platform})
                            </div>
                            <div>
                              <span className="text-slate-500">Memória RAM Processo:</span>{" "}
                              {usageData.runtime.formattedRss} (Heap:{" "}
                              {usageData.runtime.formattedHeap})
                            </div>
                            <div className="break-all">
                              <span className="text-slate-500">Pasta Uploads:</span>{" "}
                              <code className="text-[10px] text-amber-300">
                                {usageData.storage.uploads.path}
                              </code>
                            </div>
                            <div className="break-all">
                              <span className="text-slate-500">Pasta Backups:</span>{" "}
                              <code className="text-[10px] text-emerald-300">
                                {usageData.storage.backups.path}
                              </code>
                            </div>
                          </div>
                        </div>
                      </div>
                    </>
                  )}
                </div>

                {/* Zona de Perigo: Resetar Banco de Dados */}
                <form
                  onSubmit={handleResetDatabase}
                  className="rounded-2xl border border-rose-500/40 bg-rose-950/15 p-6 space-y-4"
                >
                  <div>
                    <h3 className="text-base font-bold text-rose-300 flex items-center gap-2">
                      <AlertTriangle className="h-4 w-4 text-rose-400" />
                      Zona de Perigo: Resetar Banco de Dados
                    </h3>
                    <p className="text-xs text-slate-300 mt-1">
                      Remove todos os projetos, páginas da wiki, cards, boards, mapas e convites.
                      Um backup completo em JSON será salvo automaticamente na pasta persistente de
                      backups antes da limpeza, e sua conta de administrador + configurações SMTP serão mantidas.
                    </p>
                  </div>

                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={resetRemoveUsers}
                      onChange={(e) => setResetRemoveUsers(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-600 bg-slate-900 text-rose-500"
                    />
                    <span className="text-xs text-slate-300">
                      Remover também todas as outras contas de usuários (mantendo apenas você)
                    </span>
                  </label>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-semibold text-rose-200 block mb-1">
                        Digite <code>RESETAR BANCO</code> para confirmar
                      </label>
                      <input
                        type="text"
                        required
                        value={resetPhrase}
                        onChange={(e) => setResetPhrase(e.target.value)}
                        placeholder="RESETAR BANCO"
                        className="w-full px-3 py-2 rounded-lg bg-[#12151e] border border-rose-500/40 text-sm text-white outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-rose-200 block mb-1">
                        Sua Senha de Administrador
                      </label>
                      <input
                        type="password"
                        required
                        value={resetPassword}
                        onChange={(e) => setResetPassword(e.target.value)}
                        placeholder="••••••••••••"
                        className="w-full px-3 py-2 rounded-lg bg-[#12151e] border border-rose-500/40 text-sm text-white outline-none"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={resettingDb || resetPhrase !== "RESETAR BANCO"}
                      className="px-5 py-2.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition disabled:opacity-40"
                    >
                      {resettingDb ? "Gerando Backup e Resetando..." : "Resetar Banco de Dados"}
                    </button>
                  </div>
                </form>
              </div>
            )}
          </section>
        </div>
      </main>

      {/* MODAL: EDITAR USUÁRIO E ESCOPOS */}
      {editingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="w-full max-w-2xl rounded-2xl border border-slate-800 bg-[#12151e] p-6 shadow-2xl my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="text-base font-bold text-white">
                Gerenciar Usuário: {editingUser.name}
              </h3>
              <button
                onClick={() => setEditingUser(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveUserEdit} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">Nome</label>
                  <input
                    type="text"
                    required
                    value={editUserName}
                    onChange={(e) => setEditUserName(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#181c28] border border-slate-700 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">E-mail</label>
                  <input
                    type="email"
                    required
                    value={editUserEmail}
                    onChange={(e) => setEditUserEmail(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#181c28] border border-slate-700 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">
                    Perfil na Plataforma
                  </label>
                  <select
                    value={editUserRole}
                    onChange={(e) =>
                      setEditUserRole(e.target.value as "default" | "admin" | "guest")
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[#181c28] border border-slate-700 text-sm text-white"
                  >
                    <option value="default">Default (Criador)</option>
                    <option value="guest">Guest (Visualizador)</option>
                    <option value="admin">Admin (Total)</option>
                  </select>
                </div>
              </div>

              {renderScopesSelector(editUserScopes, setEditUserScopes, editUserRole)}

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-400"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-black text-xs font-bold"
                >
                  Salvar Alterações
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: EDITAR PROJETO / TRANSFERIR PROPRIETÁRIO */}
      {editingProj && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-[#12151e] p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="text-base font-bold text-white">Gerenciar Projeto</h3>
              <button
                onClick={() => setEditingProj(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveAdminProject} className="mt-4 space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">
                  Nome do Projeto
                </label>
                <input
                  type="text"
                  required
                  value={editProjName}
                  onChange={(e) => setEditProjName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#181c28] border border-slate-700 text-sm text-white"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">
                  Proprietário (Dono)
                </label>
                <select
                  value={editProjOwnerId}
                  onChange={(e) => setEditProjOwnerId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#181c28] border border-slate-700 text-sm text-white"
                >
                  {usersList
                    .filter((u) => u.role !== "guest")
                    .map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name} ({u.email})
                      </option>
                    ))}
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditingProj(null)}
                  className="px-4 py-2 text-xs text-slate-400"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-black text-xs font-bold"
                >
                  Salvar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
