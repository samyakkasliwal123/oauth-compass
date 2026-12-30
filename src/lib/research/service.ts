import { createHash } from "node:crypto";
import { GenerateGuideInput, GenerateGuideInputSchema } from "@/lib/schema";
import { OAuthGuide } from "@/types/guide";
import { validateSafePublicUrl } from "@/lib/ssrf";
import { getCuratedGuide, getGuide, saveGuide } from "@/lib/storage";
import { gatherEvidence } from "./evidence";
import { buildStarterGuide } from "./fallback";
import { generateWithGemini, getGeminiKey } from "./gemini";
import { tailorCheckedGuide } from "./recommend";
import { ResearchRequest } from "./types";

export type ResearchStage = "searching" | "reviewing" | "generating";

export interface ResearchProgress {
  stage: ResearchStage;
  message: string;
}

export interface ResearchResult {
  guide: OAuthGuide;
  /** True when the guide can be opened at /guides/{id}. Otherwise use a self-contained link. */
  saved: boolean;
}

/** An error whose message is safe and useful to show to the visitor. */
export class InputError extends Error {}

export function slugify(name: string): string {
  return (
    name
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60)
      .replace(/-+$/, "") || "app"
  );
}

export function normalizeInput(rawInput: GenerateGuideInput): ResearchRequest {
  const input = GenerateGuideInputSchema.parse(rawInput);
  const legacy = input.appNameOrUrl?.trim() ?? "";
  const legacyIsUrl = /^https?:\/\//i.test(legacy) || /^[^\s]+\.[a-z]{2,}/i.test(legacy);

  let appName = input.appName?.trim() || (legacyIsUrl ? "" : legacy);
  const website =
    input.appWebsite?.trim() || (legacyIsUrl ? legacy : `${slugify(appName).replace(/-/g, "")}.com`);

  const check = validateSafePublicUrl(website);
  if (!check.isValid || !check.sanitizedUrl || !check.hostname) {
    throw new InputError(check.errorMessage ?? "That website address cannot be used.");
  }
  if (!appName) {
    appName = check.hostname.replace(/^(www|api|app|docs|developers?)\./, "").split(".")[0];
  }
  appName = appName.charAt(0).toUpperCase() + appName.slice(1);

  const slug = slugify(appName);
  const userGoal = input.userGoal?.trim() || "Read and write data on behalf of a user";
  const audience = input.intendedAudience ?? input.distributionGoal ?? "internal";
  const branding = input.brandingRequirement;
  const websiteUrl = check.sanitizedUrl;

  // The same question always gets the same ID, and a different goal gets a different one.
  const hash = createHash("sha256")
    .update(JSON.stringify([appName.toLowerCase(), websiteUrl, userGoal, audience, branding]))
    .digest("hex")
    .slice(0, 10);

  return { id: `${slug}-${hash}`, slug, appName, websiteUrl, userGoal, audience, branding };
}

export async function generateOAuthGuide(
  input: GenerateGuideInput,
  onProgress: (update: ResearchProgress) => void = () => {}
): Promise<ResearchResult> {
  const request = normalizeInput(input);

  // Apps we have already checked by hand: apply this person's answers to the checked facts.
  const checked = getCuratedGuide(request.slug);
  if (checked) {
    onProgress({ stage: "generating", message: `Fitting our checked ${checked.appName} guide to your goal...` });
    const guide = tailorCheckedGuide(checked, request);
    return { guide, saved: await saveGuide(guide) };
  }

  const existing = await getGuide(request.id);
  if (existing && existing.researchVersion !== "3.0-starter") {
    return { guide: existing, saved: true };
  }

  onProgress({ stage: "searching", message: `Looking for ${request.appName} OAuth documentation...` });
  const evidence = await gatherEvidence(request);

  onProgress({
    stage: "reviewing",
    message: `Found ${evidence.length} relevant ${evidence.length === 1 ? "page" : "pages"}. Sorting official from secondary...`,
  });

  onProgress({ stage: "generating", message: "Writing your guide. This usually takes under a minute..." });
  const apiKey = getGeminiKey();
  const generated = apiKey && evidence.length > 0 ? await generateWithGemini(apiKey, request, evidence) : null;
  const reason = !apiKey ? "not-configured" : evidence.length === 0 ? "no-evidence" : "failed";
  const guide = generated ?? buildStarterGuide(request, evidence, reason);

  return { guide, saved: await saveGuide(guide) };
}
