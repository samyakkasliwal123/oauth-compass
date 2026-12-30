export type Audience = "personal" | "internal" | "public";
export type Branding = "provider_branding_acceptable" | "own_branding_required";

/** Validated and normalised form input. */
export interface ResearchRequest {
  id: string;
  slug: string;
  appName: string;
  websiteUrl: string;
  userGoal: string;
  audience: Audience;
  branding: Branding;
}

export interface EvidenceItem {
  title: string;
  url: string;
  content: string;
  domain: string;
  /** True only when the page is on the provider's own domain. */
  isOfficial: boolean;
}
