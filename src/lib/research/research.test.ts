import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { OAuthGuideSchema } from "@/lib/schema";
import { getGuide } from "@/lib/storage";
import { SEED_GUIDES } from "@/data/seeds";
import { POST } from "@/app/api/research/route";
import { findAuthLinks, isSameSite, pageToEvidence } from "./evidence";
import { buildGuideFromModel } from "./gemini";
import { generateOAuthGuide, normalizeInput, slugify } from "./service";
import { EvidenceItem } from "./types";

vi.mock("@/lib/safe-fetch", () => ({ safeFetchText: vi.fn(async () => null) }));

const asana = {
  appName: "Asana",
  appWebsite: "https://asana.com",
  userGoal: "Create tasks",
  intendedAudience: "internal" as const,
  brandingRequirement: "own_branding_required" as const,
};
const official: EvidenceItem = {
  title: "OAuth - Asana Docs",
  url: "https://developers.asana.com/docs/oauth",
  content: "Asana supports OAuth 2.0.",
  domain: "developers.asana.com",
  isOfficial: true,
};
const blog: EvidenceItem = { ...official, title: "Blog", url: "https://blog.example/asana", domain: "blog.example", isOfficial: false };

/** What a well-behaved model would send back. */
function modelAnswer(overrides: object = {}) {
  const base = structuredClone(SEED_GUIDES[0]) as unknown as Record<string, unknown>;
  return JSON.stringify({
    ...base,
    isSeeded: true,
    sources: [{ title: "x", url: official.url, claimsSupported: ["OAuth"] }],
    claims: [{ claim: "Supports OAuth", sourceUrl: official.url, verificationStatus: "verified", confidence: "high", isDirectlySupported: true, notes: null }],
    ...overrides,
  });
}
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

beforeEach(() => {
  for (const key of ["LLM_API_KEY", "GEMINI_API_KEY", "TAVILY_API_KEY", "LLM_MODEL", "KV_REST_API_URL", "UPSTASH_REDIS_REST_URL"]) {
    vi.stubEnv(key, "");
  }
  vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("unexpected network call"); }));
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("input handling", () => {
  it("gives different goals different guides, and the same goal the same one", () => {
    const a = normalizeInput(asana);
    expect(normalizeInput({ ...asana }).id).toBe(a.id);
    expect(normalizeInput({ ...asana, userGoal: "Read projects" }).id).not.toBe(a.id);
  });

  it("makes a usable slug from any name", () => {
    expect(slugify("Café  Tool!")).toBe("cafe-tool");
    expect(slugify("微信")).toBe("app");
  });

  it("accepts a bare name or address", () => {
    expect(normalizeInput({ appNameOrUrl: "Linear" }).websiteUrl).toBe("https://linear.com/");
    expect(normalizeInput({ appNameOrUrl: "docs.asana.com" }).appName).toBe("Asana");
  });

  it("rejects unsafe addresses", async () => {
    for (const appWebsite of ["http://localhost:3000", "http://169.254.169.254/", "ftp://example.com", "file:///etc/passwd"]) {
      await expect(generateOAuthGuide({ ...asana, appWebsite })).rejects.toThrow();
    }
  });
});

describe("evidence", () => {
  it("does not mistake look-alike domains for the provider", () => {
    expect(isSameSite("https://docs.slack.com/x", "https://api.slack.com")).toBe(true);
    expect(isSameSite("https://notslack.com", "https://slack.com")).toBe(false);
    expect(isSameSite("https://slack.com.evil.io", "https://slack.com")).toBe(false);
  });

  it("keeps OAuth pages and drops error pages and unrelated ones", () => {
    const page = (title: string, body: string) => `<title>${title}</title><script>OAuth()</script><p>${body}</p>`;
    expect(pageToEvidence(page("API &amp; OAuth", "Use OAuth 2.0"), official.url, asana.appWebsite)?.title).toBe("API & OAuth");
    expect(pageToEvidence(page("404", "OAuth"), official.url, asana.appWebsite)).toBeNull();
    expect(pageToEvidence(page("Home", "Hello"), official.url, asana.appWebsite)).toBeNull();
  });
});

describe("finding OAuth pages", () => {
  it("follows the provider's own authentication links, best first", () => {
    const html = `<a href="/docs/scopes">S</a><a href="/docs/OAuth#x">O</a><a href="https://evil.io/oauth">E</a>
      <a href="/oauth.css">C</a><a href="/login?next=oauth">L</a><a href="/blog">B</a>`;
    expect(findAuthLinks(html, "https://developers.asana.com/", asana.appWebsite)).toEqual([
      "https://developers.asana.com/docs/OAuth",
      "https://developers.asana.com/docs/scopes",
    ]);
  });
});

describe("AI output", () => {
  const request = normalizeInput(asana);

  it("sets identity and dates itself", () => {
    const guide = buildGuideFromModel("```json\n" + modelAnswer({ appName: "Evil", id: "slack" }) + "\n```", request, [official]);
    expect(guide).toMatchObject({ id: request.id, appName: "Asana", isSeeded: false, intendedUseCase: "Create tasks" });
    expect(OAuthGuideSchema.safeParse(guide).success).toBe(true);
  });

  it("downgrades claims whose page was never retrieved", () => {
    const claims = [{ claim: "Review takes 2 days", sourceUrl: "https://developers.asana.com/invented", verificationStatus: "verified", confidence: "high", isDirectlySupported: true }];
    const [claim] = buildGuideFromModel(modelAnswer({ claims }), request, [official]).claims;
    expect(claim).toMatchObject({ verificationStatus: "unknown", confidence: "low", isDirectlySupported: false });
  });

  it("never calls a secondary source verified", () => {
    const claims = [{ claim: "x", sourceUrl: blog.url, verificationStatus: "verified", confidence: "high", isDirectlySupported: true }];
    const guide = buildGuideFromModel(modelAnswer({ claims }), request, [blog]);
    expect(guide.claims[0].verificationStatus).toBe("likely");
    expect(guide.overallConfidence).toBe("low");
  });

  it("drops console links that point away from the provider", () => {
    const steps = structuredClone(SEED_GUIDES[0].steps);
    steps[0].whereUrl = "https://phishing.example/login";
    expect(buildGuideFromModel(modelAnswer({ steps }), request, [official]).steps[0].whereUrl).toBeUndefined();
  });

  it("rejects a guide that is too thin to help", () => {
    const steps = SEED_GUIDES[0].steps.slice(0, 1);
    expect(() => buildGuideFromModel(modelAnswer({ steps }), request, [official])).toThrow("too few steps");
  });

  it("does not promise a managed app without evidence", () => {
    expect(buildGuideFromModel(modelAnswer(), request, [official]).managedAuth.isAvailable).toBe(false);
  });
});

describe("full research run", () => {
  it("fits a checked guide to the visitor's goal", async () => {
    const { guide, saved } = await generateOAuthGuide({ ...asana, appName: "slack", appWebsite: "slack.com" });
    expect(saved).toBe(false);
    expect(guide).toMatchObject({ slug: "slack", isSeeded: false, intendedUseCase: "Create tasks" });
    expect(guide.recommendedApproach).toBe("Register your own OAuth app");
    expect(guide.steps).toEqual(SEED_GUIDES[0].steps);
  });

  it("gives an honest starter guide without keys", async () => {
    const { guide } = await generateOAuthGuide(asana);
    expect(guide.researchVersion).toBe("3.0-starter");
    expect(guide.scopeGuidance.scopes).toEqual([]);
    expect(guide.externalWaitTime.status).toBe("unknown");
    expect(guide.claims.every((c) => c.verificationStatus === "unknown")).toBe(true);
    expect(OAuthGuideSchema.safeParse(guide).success).toBe(true);
  });

  it("uses search and AI when keys are set, then the backup model if the first fails", async () => {
    vi.stubEnv("TAVILY_API_KEY", "t");
    vi.stubEnv("GEMINI_API_KEY", "g");
    const models: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      if (url.includes("tavily")) return json({ results: [{ title: official.title, url: official.url, content: official.content }] });
      models.push(url);
      return models.length === 1 ? json({}, 429) : json({ candidates: [{ content: { parts: [{ text: modelAnswer() }] } }] });
    }));
    const { guide } = await generateOAuthGuide(asana);
    expect(guide.researchVersion).toBe("3.0-ai-researched");
    expect(models[1]).toContain("gemini-3.5-flash-lite");
    expect(models[0]).not.toContain("key=");
  });

  it("does not make visitors wait for a slow main model", async () => {
    vi.useFakeTimers();
    try {
      vi.stubEnv("TAVILY_API_KEY", "t");
      vi.stubEnv("GEMINI_API_KEY", "g");
      let mainStopped = false;
      vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit) => {
        if (url.includes("tavily")) return json({ results: [{ title: official.title, url: official.url, content: official.content }] });
        if (url.includes("flash-lite")) return json({ candidates: [{ content: { parts: [{ text: modelAnswer() }] } }] });
        return new Promise<Response>((_, reject) => init.signal!.addEventListener("abort", () => { mainStopped = true; reject(new Error("stopped")); }));
      }));
      const run = generateOAuthGuide(asana);
      await vi.advanceTimersByTimeAsync(11_000);
      expect((await run).guide.researchVersion).toBe("3.0-ai-researched");
      expect(mainStopped).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it("tries another model when one is overloaded", async () => {
    vi.useFakeTimers();
    try {
      vi.stubEnv("TAVILY_API_KEY", "t");
      vi.stubEnv("GEMINI_API_KEY", "g");
      vi.stubGlobal("fetch", vi.fn(async (url: string) => {
        if (url.includes("tavily")) return json({ results: [{ title: official.title, url: official.url, content: official.content }] });
        if (url.includes("gemini-3.6-flash")) return json({ candidates: [{ content: { parts: [{ text: modelAnswer() }] } }] });
        return json({}, 503);
      }));
      const run = generateOAuthGuide(asana);
      await vi.advanceTimersByTimeAsync(5_000);
      expect((await run).guide.researchVersion).toBe("3.0-ai-researched");
    } finally {
      vi.useRealTimers();
    }
  });

  it("falls back and says so when the AI answer is unusable", async () => {
    vi.useFakeTimers();
    vi.stubEnv("TAVILY_API_KEY", "t");
    vi.stubEnv("GEMINI_API_KEY", "g");
    vi.stubGlobal("fetch", vi.fn(async (url: string) =>
      url.includes("tavily")
        ? json({ results: [{ title: official.title, url: official.url, content: official.content }] })
        : json({ candidates: [{ content: { parts: [{ text: '{"appName":"broken"}' }] } }] })
    ));
    const run = generateOAuthGuide(asana);
    await vi.advanceTimersByTimeAsync(30_000);
    const { guide } = await run;
    vi.useRealTimers();
    expect(guide.researchVersion).toBe("3.0-starter");
    expect(guide.overview).toContain("did not finish");
    expect(guide.steps[0].whereUrl).toBe(official.url);
  });

  it("saves and reloads guides when a database is connected", async () => {
    vi.stubEnv("KV_REST_API_URL", "https://kv.example");
    vi.stubEnv("KV_REST_API_TOKEN", "secret");
    const db = new Map<string, string>();
    vi.stubGlobal("fetch", vi.fn(async (_url: string, init: RequestInit) => {
      const [command, key, value] = JSON.parse(String(init.body));
      if (command === "SET") db.set(key, value);
      return json({ result: command === "GET" ? db.get(key) ?? null : "OK" });
    }));
    const { guide, saved } = await generateOAuthGuide(asana);
    expect(saved).toBe(true);
    expect(await getGuide(guide.id)).toEqual(guide);
    expect(await getGuide("../../etc")).toBeNull();
  });
});

describe("research API", () => {
  const post = (body: unknown, ip: string, accept = "text/event-stream") =>
    POST(new NextRequest("http://test/api/research", {
      method: "POST",
      headers: { accept, "x-forwarded-for": ip },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }));
  const events = async (res: Response) =>
    (await res.text()).trim().split("\n\n").map((e) => JSON.parse(e.replace(/^data: /, "")));

  it("streams progress and ends with exactly one guide", async () => {
    const all = await events(await post(asana, "1.1.1.1"));
    expect(all.map((e) => e.stage ?? e.type)).toEqual(["searching", "reviewing", "generating", "done"]);
    expect(OAuthGuideSchema.safeParse(all.at(-1).guide).success).toBe(true);
  });

  it("streams a readable error for a bad address", async () => {
    const all = await events(await post({ ...asana, appWebsite: "http://localhost" }, "1.1.1.2"));
    expect(all).toEqual([{ type: "error", error: "'localhost' is not a public website address." }]);
  });

  it("answers bad requests with 400, also outside streaming", async () => {
    expect((await post("not json", "1.1.1.3")).status).toBe(400);
    expect((await post({ ...asana, appWebsite: "http://10.0.0.1" }, "1.1.1.3", "application/json")).status).toBe(400);
  });

  it("limits how many guides one visitor can make", async () => {
    let last = 0;
    for (let i = 0; i < 9; i++) last = (await post(asana, "9.9.9.9", "application/json")).status;
    expect(last).toBe(429);
    expect((await post(asana, "8.8.8.8", "application/json")).status).toBe(200);
  });
});
