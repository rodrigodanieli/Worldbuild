import type { CurrentUser } from "@/lib/auth";

export type PlatformRole = "admin" | "default" | "guest";
export type ProjectSection = "wiki" | "cards" | "board" | "maps" | "timeline";

export interface ShareGranularPermissions {
  allowedSections: ProjectSection[];
  /** null ou vazio = todas as páginas não-secretas permitidas; array com IDs = apenas estas páginas da wiki */
  allowedPageIds?: string[] | null;
  /** null ou vazio = todos os boards permitidos; array com IDs = apenas estes boards */
  allowedBoardIds?: string[] | null;
}

export const ALL_PROJECT_SECTIONS: ProjectSection[] = [
  "wiki",
  "cards",
  "board",
  "maps",
  "timeline",
];

export function normalizePlatformRole(role: string | null | undefined): PlatformRole {
  if (role === "admin") return "admin";
  if (role === "guest") return "guest";
  return "default"; // retrocompatível com "user" ou "default"
}

export function isPlatformAdmin(user: Pick<CurrentUser, "role"> | null | undefined): boolean {
  return normalizePlatformRole(user?.role) === "admin";
}

export function isPlatformGuest(user: Pick<CurrentUser, "role"> | null | undefined): boolean {
  return normalizePlatformRole(user?.role) === "guest";
}

export function canCreateProjects(user: Pick<CurrentUser, "role"> | null | undefined): boolean {
  if (!user) return false;
  const role = normalizePlatformRole(user.role);
  return role === "admin" || role === "default";
}

export function parseSharePermissions(rawJson: string | null | undefined): ShareGranularPermissions {
  if (!rawJson) {
    return {
      allowedSections: [...ALL_PROJECT_SECTIONS],
      allowedPageIds: null,
      allowedBoardIds: null,
    };
  }
  try {
    const parsed = JSON.parse(rawJson);
    const sections = Array.isArray(parsed.allowedSections)
      ? parsed.allowedSections.filter((s: string) =>
          ALL_PROJECT_SECTIONS.includes(s as ProjectSection)
        )
      : [...ALL_PROJECT_SECTIONS];

    return {
      allowedSections: sections,
      allowedPageIds:
        Array.isArray(parsed.allowedPageIds) && parsed.allowedPageIds.length > 0
          ? parsed.allowedPageIds
          : null,
      allowedBoardIds:
        Array.isArray(parsed.allowedBoardIds) && parsed.allowedBoardIds.length > 0
          ? parsed.allowedBoardIds
          : null,
    };
  } catch {
    return {
      allowedSections: [...ALL_PROJECT_SECTIONS],
      allowedPageIds: null,
      allowedBoardIds: null,
    };
  }
}

export interface ProjectAccessEvaluation {
  hasAccess: boolean;
  canEdit: boolean;
  canManageProject: boolean;
  allowedSections: ProjectSection[];
  allowedPageIds: string[] | null;
  allowedBoardIds: string[] | null;
}

/**
 * Avalia o acesso de um usuário a um projeto específico, respeitando:
 * - Admin: acesso total e gerência em todos os projetos.
 * - Dono (default/admin): acesso total e gerência nos próprios projetos.
 * - Guest: SOMENTE leitura, limitado aos projetos compartilhados e às seções/páginas/boards permitidos.
 * - Default compartilhado: leitura ou edição conforme o `share.role` ("viewer" vs "editor"/"player"), respeitando escopos se definidos.
 */
export function evaluateProjectAccess(
  user: CurrentUser,
  project: {
    ownerId: string;
    shares?: Array<{
      sharedWithEmail: string;
      sharedWithUserId: string | null;
      role: string;
      permissionsJson?: string | null;
    }>;
  }
): ProjectAccessEvaluation {
  const platformRole = normalizePlatformRole(user.role);

  if (platformRole === "admin" || project.ownerId === user.id) {
    return {
      hasAccess: true,
      canEdit: platformRole !== "guest",
      canManageProject: platformRole === "admin" || project.ownerId === user.id,
      allowedSections: [...ALL_PROJECT_SECTIONS],
      allowedPageIds: null,
      allowedBoardIds: null,
    };
  }

  const share = project.shares?.find(
    (s) =>
      s.sharedWithUserId === user.id ||
      s.sharedWithEmail.toLowerCase() === user.email.toLowerCase()
  );

  if (!share) {
    return {
      hasAccess: false,
      canEdit: false,
      canManageProject: false,
      allowedSections: [],
      allowedPageIds: [],
      allowedBoardIds: [],
    };
  }

  const perms = parseSharePermissions(share.permissionsJson);
  const canEdit = platformRole !== "guest" && share.role !== "viewer";

  return {
    hasAccess: true,
    canEdit,
    canManageProject: false,
    allowedSections: perms.allowedSections,
    allowedPageIds: perms.allowedPageIds ?? null,
    allowedBoardIds: perms.allowedBoardIds ?? null,
  };
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 Bytes";
  const units = ["Bytes", "KB", "MB", "GB", "TB"];
  const k = 1024;
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(k)), units.length - 1);
  const value = bytes / Math.pow(k, i);
  return `${i === 0 ? Math.round(value) : value.toFixed(2)} ${units[i]}`;
}
