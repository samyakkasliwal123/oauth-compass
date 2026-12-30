import { safeFetchText } from "@/lib/safe-fetch";
import { HttpUrlSchema } from "@/lib/schema";
import { EvidenceItem, ResearchRequest } from "./types";

export function hostOf(url: string): string {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return "";
  }
}

export function baseDomain(url: string): string {
  return hostOf(url).replace(/^(www|api|app|docs|developer|developers|dev)\.(?=[^.]+\.)/, "");
}

/** Same site means the exact domain or a true subdomain: "notslack.com" is not "slack.com". */
export function isSameSite(url: string, websiteUrl: string): boolean {
  const host = hostOf(url);
  const base = baseDomain(websiteUrl);
  return base !== "" && (host === base || host.endsWith(`.${base}`));
}

async function searchTavily(apiKey: string, query: string, websiteUrl: string): Promise<EvidenceItem[]> {
  try {
    const res = await fetch("https://api.tavily.com/search", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ query, search_depth: "basic", max_results: 5 }),
      signal: AbortSignal.timeout(12_000),
    });
    if (!res.ok) {
      console.warn(`Tavily search failed with status ${res.status}`);
      return [];
    }
    const data = (await res.json()) as { results?: { title?: string; url?: string; content?: string }[] };
    return (data.results ?? []).flatMap((r) => {
      if (!r.url || !HttpUrlSchema.safeParse(r.url).success) return [];
      return [
        {
          title: r.title || r.url,
          url: r.url,
          content: (r.content || "").slice(0, 2000),
          domain: hostOf(r.url),
          isOfficial: isSameSite(r.url, websiteUrl),
        },
      ];
    });
  } catch (err) {
    console.warn("Tavily search failed:", err instanceof Error ? err.message : err);
    return [];
  }
}

function decodeEntities(text: string): string {
  return text
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#(?:39|x27);/gi, "'")
    .replace(/&amp;/g, "&");
}

/** Turns a fetched page into evidence, or null if it is not a useful developer page. */
export function pageToEvidence(html: string, url: string, websiteUrl: string): EvidenceItem | null {
  const title = decodeEntities(html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1] ?? "").trim();
  if (/\b(404|not found|page not found)\b/i.test(title)) return null;
  if (!isSameSite(url, websiteUrl)) return null;

  // Prefer the article itself, so menus do not crowd out the useful text.
  const cleaned = html.replace(/<(script|style|noscript|svg|nav|header|footer|aside)\b[\s\S]*?<\/\1>/gi, " ");
  const article = cleaned.match(/<(main|article)\b[\s\S]*<\/\1>/i)?.[0] ?? "";
  const text = decodeEntities(
    (/\bOAuth\b/i.test(article) ? article : cleaned)
      .replace(/<!--[\s\S]*?-->/g, " ")
      .replace(/<[^>]+>/g, " ")
  )
    .replace(/\s+/g, " ")
    .trim();

  const mention = text.search(/\bOAuth\b/i);
  if (mention === -1) return null;

  const start = Math.max(0, mention - 200);
  return {
    title: (title || url).slice(0, 200),
    url,
    content: text.slice(start, start + 6000),
    domain: hostOf(url),
    isOfficial: true,
  };
}

/** Finds links to authentication pages on the provider's own site, best matches first. */
export function findAuthLinks(html: string, pageUrl: string, websiteUrl: string): string[] {
  const links = new Map<string, number>();
  for (const [, href] of html.matchAll(/href=["']([^"'#]+)/gi)) {
    let url: URL;
    try {
      url = new URL(decodeEntities(href), pageUrl);
    } catch {
      continue;
    }
    const path = url.pathname.toLowerCase();
    if (!isSameSite(url.href, websiteUrl) || /\.(css|js|png|svg|jpe?g|pdf|xml|json|woff2?)$/.test(path)) continue;
    if (/log-?in|sign-?(in|up)|register/.test(path)) continue;
    const score = /oauth/.test(path) ? 3 : /authenticat|authoriz/.test(path) ? 2 : /scopes|permissions/.test(path) ? 1 : 0;
    if (score > 0) links.set(url.origin + url.pathname, score);
  }
  return [...links].sort((x, y) => y[1] - x[1]).map(([url]) => url);
}

/** Without a search key, find OAuth pages on the provider's own site and follow their links once. */
async function probeWebsite(websiteUrl: string): Promise<EvidenceItem[]> {
  const base = baseDomain(websiteUrl);
  const roots = [`https://developers.${base}`, `https://developer.${base}`, `https://docs.${base}`, `https://${base}`];
  const first = [
    websiteUrl,
    ...roots.slice(0, 3),
    ...roots.flatMap((root) => [`${root}/docs/oauth`, `${root}/docs/authentication`]),
    `https://${base}/developers`,
    `https://${base}/docs`,
  ];
  const seen = new Set(first.map(normalizeUrl));

  const load = async (urls: string[]) =>
    (await Promise.all(urls.map((url) => safeFetchText(url)))).flatMap((page) =>
      page && page.status === 200 ? [page] : []
    );

  const pages = await load(first);
  const next = [...new Set(pages.flatMap((page) => findAuthLinks(page.text, page.url, websiteUrl)))]
    .filter((url) => !seen.has(normalizeUrl(url)))
    .slice(0, 8);
  pages.push(...(await load(next)));

  // Pages about OAuth come before pages that only mention it.
  const relevance = (item: EvidenceItem) =>
    (/oauth|authenticat|authoriz/i.test(`${item.title} ${item.url}`) ? 100 : 0) +
    (item.content.match(/oauth|redirect_uri|client_id|scope/gi)?.length ?? 0);
  return pages
    .flatMap((page) => pageToEvidence(page.text, page.url, websiteUrl) ?? [])
    .sort((x, y) => relevance(y) - relevance(x))
    .slice(0, 8);
}

export async function gatherEvidence(request: ResearchRequest): Promise<EvidenceItem[]> {
  const { appName, websiteUrl, userGoal } = request;
  const apiKey = process.env.TAVILY_API_KEY?.trim();
  let results: EvidenceItem[] = [];

  if (apiKey) {
    const queries = [
      `${appName} OAuth 2.0 documentation create app client ID client secret`,
      `${appName} OAuth redirect URI callback URL rules localhost HTTPS`,
      `${appName} API scopes permissions ${userGoal}`.slice(0, 380),
      `${appName} OAuth app review verification process how long`,
      `Composio ${appName} toolkit managed OAuth`,
    ];
    results = (await Promise.all(queries.map((q) => searchTavily(apiKey, q, websiteUrl)))).flat();
  }
  if (results.length === 0) {
    results = await probeWebsite(websiteUrl);
  }

  const unique = new Map<string, EvidenceItem>();
  for (const item of results) {
    const key = normalizeUrl(item.url);
    if (!unique.has(key)) unique.set(key, item);
  }
  return [...unique.values()].sort((a, b) => Number(b.isOfficial) - Number(a.isOfficial)).slice(0, 16);
}

/** Compares URLs without caring about fragments or a trailing slash. */
export function normalizeUrl(url: string): string {
  return url.replace(/#.*$/, "").replace(/\/+$/, "").toLowerCase();
}
