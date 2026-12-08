/** Only static, currently permitted workspace routes are persisted; never record IDs or search text. */
export type WorkspacePreferences = { pinned: string[]; recent: string[] };
export const EMPTY_WORKSPACE_PREFERENCES: WorkspacePreferences = { pinned: [], recent: [] };
const LIMIT = 8;

export function workspacePreferenceKey(schoolSlug: string, membershipId: string) {
  return `schooldb:workspace:v1:${encodeURIComponent(schoolSlug)}:${encodeURIComponent(membershipId)}`;
}

export function sanitizeWorkspacePreferences(value: unknown, allowed: ReadonlySet<string>): WorkspacePreferences {
  const input = value && typeof value === "object" ? value as Partial<WorkspacePreferences> : {};
  const clean = (list: unknown) => Array.isArray(list)
    ? [...new Set(list.filter((entry): entry is string => typeof entry === "string" && allowed.has(entry)))].slice(0, LIMIT)
    : [];
  return { pinned: clean(input.pinned), recent: clean(input.recent) };
}

export function updateWorkspacePreferences(
  value: WorkspacePreferences, href: string, action: "pin" | "visit", allowed: ReadonlySet<string>,
): WorkspacePreferences {
  const current = sanitizeWorkspacePreferences(value, allowed);
  if (!allowed.has(href)) return current;
  if (action === "pin") {
    return { ...current, pinned: current.pinned.includes(href)
      ? current.pinned.filter(entry => entry !== href)
      : [href, ...current.pinned].slice(0, LIMIT) };
  }
  return { ...current, recent: [href, ...current.recent.filter(entry => entry !== href)].slice(0, LIMIT) };
}

export function parseWorkspacePreferences(raw: string | null, allowed: ReadonlySet<string>) {
  try { return sanitizeWorkspacePreferences(raw ? JSON.parse(raw) : null, allowed); }
  catch { return sanitizeWorkspacePreferences(null, allowed); }
}
