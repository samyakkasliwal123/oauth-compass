import { OAuthGuide } from "@/types/guide";
import { ResearchRequest } from "./types";

const AUDIENCE_TEXT = {
  personal: "only you",
  internal: "your own team",
  public: "customers outside your organisation",
};

/** Turns the branding and audience answers into a recommendation for one app. */
export function recommend(
  request: ResearchRequest,
  managedAvailable: boolean,
  waitSummary: string
): Pick<OAuthGuide, "recommendedApproach" | "recommendationRationale" | "nextAction"> {
  const { appName, audience, branding } = request;
  const wait =
    audience === "public"
      ? `Because it is for ${AUDIENCE_TEXT.public}, plan around the approval time: ${waitSummary}`
      : `Because it is for ${AUDIENCE_TEXT[audience]}, a public marketplace listing is not needed.`;

  if (branding === "own_branding_required") {
    return {
      recommendedApproach: "Register your own OAuth app",
      recommendationRationale: `You want your own name on the consent screen, and that needs an app registered under your account with ${appName}. ${wait}`,
      nextAction: `Start with step 1 of the checklist and register your app with ${appName}.`,
    };
  }
  if (managedAvailable) {
    return {
      recommendedApproach: "Start with a managed OAuth app",
      recommendationRationale: `You are fine with another name on the consent screen, so a managed app (Composio) lets you skip registration and token storage. ${wait}`,
      nextAction: "Try the managed connection first. Use the checklist below if you later need your own app.",
    };
  }
  return {
    recommendedApproach: "Register your own OAuth app",
    recommendationRationale: `We could not confirm a managed OAuth option for ${appName}, so registering your own app is the dependable route. ${wait}`,
    nextAction: `Start with step 1 of the checklist and find the developer settings for ${appName}.`,
  };
}

export function userContextOf(request: ResearchRequest): OAuthGuide["userContext"] {
  return {
    userGoal: request.userGoal,
    distributionGoal: request.audience,
    brandingRequirement: request.branding,
  };
}

/** Applies someone's goal, audience and branding to a guide that has already been checked. */
export function tailorCheckedGuide(guide: OAuthGuide, request: ResearchRequest): OAuthGuide {
  return {
    ...guide,
    ...recommend(request, guide.managedAuth.isAvailable, guide.externalWaitTime.summary),
    id: request.id,
    isSeeded: false,
    intendedUseCase: request.userGoal,
    generatedAt: new Date().toISOString(),
    userContext: userContextOf(request),
  };
}
