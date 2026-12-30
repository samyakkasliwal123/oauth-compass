/** A short list of guides this visitor made, kept only in their own browser. */
export interface RecentGuide {
  id: string;
  appName: string;
  goal: string;
  path: string;
}

const KEY = "oauth_compass_recent";
const MAX = 6;

export function readRecent(): RecentGuide[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    if (!Array.isArray(value)) return [];
    return value.filter(
      (g): g is RecentGuide =>
        typeof g?.id === "string" &&
        typeof g.appName === "string" &&
        typeof g.goal === "string" &&
        typeof g.path === "string" &&
        g.path.startsWith("/guides/")
    );
  } catch {
    return [];
  }
}

export function addRecent(guide: RecentGuide): void {
  try {
    localStorage.setItem(KEY, JSON.stringify([guide, ...readRecent().filter((g) => g.id !== guide.id)].slice(0, MAX)));
  } catch {
    // Storage can be full or switched off. The guide itself still opens.
  }
}
