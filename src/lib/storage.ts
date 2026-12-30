import { OAuthGuide } from "@/types/guide";
import { SEED_GUIDES } from "@/data/seeds";
import { OAuthGuideSchema } from "@/lib/schema";
import { isKvConfigured, kvCommand } from "@/lib/kv";

const key = (id: string) => `guide:${id}`;

/** The guides that ship with the app. These are reviewed in the repository. */
export function getCuratedGuides(): OAuthGuide[] {
  return SEED_GUIDES;
}

export function getCuratedGuide(idOrSlug: string): OAuthGuide | null {
  const wanted = idOrSlug.trim().toLowerCase();
  return SEED_GUIDES.find((g) => g.id === wanted || g.slug === wanted) ?? null;
}

/** Looks up a curated guide first, then a generated one in the optional database. */
export async function getGuide(id: string): Promise<OAuthGuide | null> {
  const curated = getCuratedGuide(id);
  if (curated) return curated;
  if (!isKvConfigured() || !/^[a-z0-9-]{1,120}$/.test(id)) return null;

  try {
    const raw = await kvCommand<string>("GET", key(id));
    if (!raw) return null;
    const parsed = OAuthGuideSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch (err) {
    console.error("Could not read guide from storage:", err);
    return null;
  }
}

/** Saves a generated guide. Returns false when no database is configured or the save failed. */
export async function saveGuide(guide: OAuthGuide): Promise<boolean> {
  if (!isKvConfigured()) return false;
  try {
    await kvCommand("SET", key(guide.id), JSON.stringify(guide));
    return true;
  } catch (err) {
    console.error("Could not save guide to storage:", err);
    return false;
  }
}
