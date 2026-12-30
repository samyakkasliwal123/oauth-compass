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

  const text = decodeEntities(
    html
      .replace(/<(script|style|noscript|svg)[\s\S]*?<\/\1>/gi, " ")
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
    content: text.slice(start, start + 1200),
    domain: hostOf(url),
    isOfficial: true,
  };
}

/** Without a search key, look for OAuth pages in the usual places on the provider's own site. */
async function probeWebsite(websiteUrl: string): Promise<EvidenceItem[]> {
  const base = baseDomain(websiteUrl);
  const candidates = [
    websiteUrl,
    `https://${base}/developers`,
    `https://${base}/docs/oauth`,
    `https://${base}/docs/api`,
    `https://${base}/docs`,
    `https://developers.${base}/`,
    `https://developer.${base}/`,
    `https://docs.${base}/`,
  ];

  const pages = await Promise.all(candidates.map((url) => safeFetchText(url)));
  return pages.flatMap((page) => {
    if (!page || page.status !== 200) return [];
    const item = pageToEvidence(page.text, page.url, websiteUrl);
    return item ? [item] : [];
  });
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
