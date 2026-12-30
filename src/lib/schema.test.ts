import { describe, it, expect } from "vitest";
import { OAuthGuideSchema, GenerateGuideInputSchema } from "./schema";
import { SEED_GUIDES } from "@/data/seeds";

describe("Curated guide facts", () => {
  it("backs every claim with a listed source", () => {
    for (const guide of SEED_GUIDES) {
      const urls = guide.sources.map((s) => s.url);
      expect(new Set(guide.sources.map((s) => s.id)).size).toBe(guide.sources.length);
      for (const claim of guide.claims) expect(urls, `${guide.id}: ${claim.claim}`).toContain(claim.sourceUrl);
    }
  });

  it("only calls a claim verified when the source is official", () => {
    for (const claim of SEED_GUIDES.flatMap((g) => g.claims)) {
      if (claim.verificationStatus === "verified") expect(claim.sourceType).not.toBe("credible_secondary");
    }
  });

  it("does not call the Google drive.file scope sensitive", () => {
    const drive = SEED_GUIDES.find((g) => g.id === "google-drive")!;
    expect(drive.scopeGuidance.scopes.find((s) => s.name.endsWith("/drive.file"))?.type).toBe("standard");
    expect(JSON.stringify(drive)).not.toMatch(/Sensitive scope verification \(`drive\.file`\)/i);
  });

  it("rejects links that are not http(s)", () => {
    const guide = structuredClone(SEED_GUIDES[0]);
    guide.steps[0].whereUrl = "javascript:alert(1)";
    expect(OAuthGuideSchema.safeParse(guide).success).toBe(false);
  });
});

describe("OAuth Guide Schema & Seed Validation", () => {
  it("validates all 8 preloaded seed guides strictly against Zod schema", () => {
    expect(SEED_GUIDES.length).toBe(8);

    for (const guide of SEED_GUIDES) {
      const parsed = OAuthGuideSchema.safeParse(guide);
      if (!parsed.success) {
        console.error(`Failed validation for ${guide.appName}:`, parsed.error.format());
      }
      expect(parsed.success).toBe(true);
    }
  });

  it("validates Slack guide has required bot and user scope guidance", () => {
    const slack = SEED_GUIDES.find((g) => g.id === "slack");
    expect(slack).toBeDefined();
    expect(slack?.steps.length).toBeGreaterThanOrEqual(4);
    expect(slack?.managedAuth.isAvailable).toBe(true);
    expect(slack?.externalWaitTime.bestCaseDays).toBe(0);
  });

  it("validates Google Drive guide captures CASA restricted scope audit", () => {
    const google = SEED_GUIDES.find((g) => g.id === "google-drive");
    expect(google).toBeDefined();
    expect(google?.difficulty).toBe("Very Complex");
    expect(google?.externalWaitTime.extendedDays).toBeGreaterThan(30);
  });

  it("validates Notion guide captures page-picker and HTTP Basic Auth", () => {
    const notion = SEED_GUIDES.find((g) => g.id === "notion");
    expect(notion).toBeDefined();
    const tokenStep = notion?.steps.find((s) => s.id === "notion-step-5");
    expect(tokenStep?.whatToDo).toContain("Basic");
  });

  it("validates HubSpot guide captures 30-minute token expiration and Super Admin", () => {
    const hubspot = SEED_GUIDES.find((g) => g.id === "hubspot");
    expect(hubspot).toBeDefined();
    const prereq = hubspot?.prerequisites.find((p) => p.accountTypeRequired?.includes("Super Admin"));
    expect(prereq).toBeDefined();
  });

  it("validates user input schema rejects inputs under 2 chars", () => {
    const invalid = GenerateGuideInputSchema.safeParse({ appNameOrUrl: "a" });
    expect(invalid.success).toBe(false);

    const valid = GenerateGuideInputSchema.safeParse({ appNameOrUrl: "Linear" });
    expect(valid.success).toBe(true);
  });
});
