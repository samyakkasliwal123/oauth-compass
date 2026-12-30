import { OAuthGuide } from "@/types/guide";
import { recommend, userContextOf } from "./recommend";
import { EvidenceItem, ResearchRequest } from "./types";

export type StarterReason = "not-configured" | "no-evidence" | "failed";

const REASON_TEXT: Record<StarterReason, string> = {
  "not-configured": "AI research is not switched on for this site, so provider-specific details are missing.",
  "no-evidence": "We found no public page about its OAuth setup, so provider-specific details are missing.",
  failed:
    "The AI research step did not finish, so provider-specific details are missing. Trying again later may give a fuller guide.",
};

/**
 * A cautious starter guide for when no AI model is available. It contains general OAuth 2.0
 * practice, labelled as such, plus links to any developer pages found. It never states
 * provider-specific scopes, limits or waiting times.
 */
export function buildStarterGuide(
  request: ResearchRequest,
  evidence: EvidenceItem[],
  reason: StarterReason
): OAuthGuide {
  const { appName, websiteUrl } = request;
  const now = new Date().toISOString();
  const today = now.slice(0, 10);
  const docs = evidence[0];
  const waitSummary = "Not publicly confirmed. Check with the provider.";

  return {
    ...recommend(request, false, waitSummary),
    id: request.id,
    slug: request.slug,
    appName,
    providerName: appName,
    websiteUrl,
    category: "Other",
    shortDescription: `Starter OAuth checklist for ${appName}, with open questions marked.`,
    overview: `This is a starter guide. It covers the steps that apply to almost every OAuth 2.0 provider${
      docs ? ` and links to the ${appName} pages we found` : ""
    }. ${REASON_TEXT[reason]}`,
    intendedUseCase: request.userGoal,
    unresolvedQuestions: [
      `Which exact ${appName} permissions (scopes) does your goal need?`,
      `Does ${appName} review apps before outside users can connect, and how long does that take?`,
      `Does ${appName} allow plain HTTP on localhost for testing?`,
      ...(docs ? [] : [`Does ${appName} support OAuth 2.0 at all? We found no public developer page that mentions it.`]),
    ],
    overallConfidence: "low",
    difficulty: "Moderate",
    difficultyExplanation: {
      stepCountScore: "Medium",
      scopeComplexity: "Granular",
      documentationClarity: docs ? "Fair" : "Sparse",
      externalApprovalRequired: false,
      overallSummary: "Default rating. We do not have enough evidence to rate this provider.",
    },
    prerequisites: [
      {
        title: `${appName} account with admin or developer access`,
        description: "Most providers only let admins or developers register an app.",
        isMandatory: true,
      },
      {
        title: "An HTTPS callback address",
        description: "The page on your server that receives the user after they approve access.",
        isMandatory: true,
      },
    ],
    activeEffortMinutes: {
      min: 20,
      max: 45,
      displayString: "20 - 45 mins (general estimate)",
      developerTasksSummary: "Registering the app, setting the callback address and testing one sign-in.",
    },
    externalWaitTime: {
      status: "unknown",
      bestCaseDays: null,
      typicalDays: null,
      extendedDays: null,
      summary: waitSummary,
      explanation: "We found no public statement about review times for this provider.",
      conditions: [],
    },
    managedAuth: {
      isAvailable: false,
      provider: "None",
      summary: `We have not confirmed a managed OAuth app for ${appName}.`,
      recommendation: "Check Composio's toolkit catalogue before registering your own app.",
      tradeoffs: {
        pros: ["No app registration", "Tokens are stored and refreshed for you"],
        cons: ["The consent screen may show another company's name", "Rate limits may be shared"],
        whenToUseCustom: ["You need your own name on the consent screen", "No managed option exists"],
      },
    },
    steps: [
      {
        id: "step-1",
        order: 1,
        title: `Find the ${appName} developer settings`,
        whatToDo: docs
          ? `Open the ${appName} developer page linked here and look for "OAuth", "Apps" or "Integrations".`
          : `Sign in to ${appName} and look for "Developer", "API", "Apps" or "Integrations" in the settings.`,
        whyItMatters: "This is where you register an app and get its client ID and client secret.",
        whereToDo: docs ? docs.title : `${appName} account settings`,
        whereUrl: docs ? docs.url : websiteUrl,
        informationNeeded: ["Admin or developer sign-in"],
        howToVerifyComplete: "You can see a form or button for creating an OAuth app.",
        failureRemedies: "Check whether API access needs a paid plan or admin rights, or ask the provider's support.",
        responsibility: "developer-must-perform",
        responsibilityReason: "It needs your own sign-in.",
        safeCheckAvailable: false,
        evidenceStatus: docs ? "likely" : "inferred",
      },
      {
        id: "step-2",
        order: 2,
        title: "Register the app and its callback address",
        whatToDo: `Create the app and add your callback address, for example \`https://yourapp.com/api/auth/${request.slug}/callback\`.`,
        whyItMatters: "Providers only send the approval code to addresses you registered.",
        whereToDo: `${appName} app settings`,
        informationNeeded: ["App name", "HTTPS callback address"],
        howToVerifyComplete: "The settings page shows a client ID and your saved callback address.",
        failureRemedies: "Use HTTPS and make sure the address matches your code exactly, including any trailing slash.",
        responsibility: "developer-must-perform",
        responsibilityReason: "It creates credentials under your account.",
        safeCheckAvailable: true,
        safeCheckDescription: "An agent can check the address format before you paste it.",
        evidenceStatus: "inferred",
      },
      {
        id: "step-3",
        order: 3,
        title: "Choose the smallest set of permissions",
        whatToDo: `List what your agent must do ("${request.userGoal}") and select only the matching permissions in the ${appName} documentation.`,
        whyItMatters: "Extra permissions put users off and can trigger longer reviews.",
        whereToDo: `${appName} API documentation`,
        informationNeeded: ["The API calls your agent will make"],
        howToVerifyComplete: "Every permission you request maps to a call your agent makes.",
        failureRemedies: "If a call fails with a permission error, add only the permission named in the error.",
        responsibility: "agent-assists",
        responsibilityReason: "An agent can propose the list; you confirm it.",
        safeCheckAvailable: false,
        evidenceStatus: "inferred",
      },
      {
        id: "step-4",
        order: 4,
        title: "Build and test the sign-in",
        whatToDo:
          "Send the user to the provider's authorization page with a random `state` value, then exchange the returned code for tokens on your server.",
        whyItMatters: "Checking `state` blocks forged sign-ins, and a server-side exchange keeps the secret private.",
        whereToDo: "Your application server",
        informationNeeded: ["Client ID", "Client secret", "Authorization and token addresses"],
        howToVerifyComplete: "A test account can connect, and one simple API call succeeds with the new token.",
        failureRemedies: "Compare the callback address in the request with the registered one, and check the code has not expired.",
        responsibility: "agent-can-perform",
        responsibilityReason: "This is ordinary code that an agent can write and test.",
        safeCheckAvailable: true,
        safeCheckDescription: "An agent can test the callback with a mock response.",
        evidenceStatus: "inferred",
      },
    ],
    redirectUriRules: {
      rules: [
        "Use HTTPS for the live callback address.",
        "Register the exact address your code sends.",
        "Avoid wildcards and # fragments.",
      ],
      allowedProtocols: ["https:"],
      wildcardAllowed: false,
      ipAddressesAllowed: false,
      notes: `These are common OAuth 2.0 practices, not confirmed ${appName} rules.`,
    },
    scopeGuidance: {
      scopes: [],
      principleExplanation: `We do not list ${appName} scopes because we could not confirm them. Ask only for what your agent needs.`,
    },
    testingVsProduction: {
      testingNotes: "Test with a separate account that holds no real data.",
      productionNotes: "Before launch, ask the provider whether outside users can connect without a review.",
    },
    commonBlockers: [
      {
        issue: "Callback address does not match",
        symptoms: "The provider shows an error page instead of the consent screen.",
        cause: "The address in your request differs from the registered one.",
        remedy: "Make both addresses identical, including https, port and trailing slash.",
        agentAssistance: "An agent can compare the two addresses.",
      },
    ],
    sources: docs
      ? evidence.slice(0, 5).map((e, i) => ({
          id: `source-${i + 1}`,
          title: e.title,
          url: e.url,
          sourceType: e.isOfficial ? ("official_docs" as const) : ("credible_secondary" as const),
          lastCheckedDate: today,
          claimsSupported: ["Mentions OAuth"],
          domain: e.domain,
        }))
      : [
          {
            id: "source-1",
            title: `${appName} website (as entered)`,
            url: websiteUrl,
            sourceType: "credible_secondary",
            lastCheckedDate: today,
            claimsSupported: ["Starting point only"],
          },
        ],
    claims: docs
      ? evidence.slice(0, 3).map((e, i) => ({
          id: `claim-${i + 1}`,
          claim: `A page titled "${e.title}" on ${e.domain} mentions OAuth.`,
          sourceUrl: e.url,
          sourceType: e.isOfficial ? ("official_docs" as const) : ("credible_secondary" as const),
          verificationStatus: e.isOfficial ? ("verified" as const) : ("likely" as const),
          confidence: "medium" as const,
          isDirectlySupported: true,
          notes: "This confirms the page exists. Read it for the details.",
        }))
      : [
          {
            id: "claim-1",
            claim: `We could not confirm how ${appName} handles OAuth.`,
            sourceUrl: websiteUrl,
            sourceType: "credible_secondary",
            verificationStatus: "unknown",
            confidence: "low",
            isDirectlySupported: false,
          },
        ],
    isSeeded: false,
    generatedAt: now,
    lastUpdated: now,
    researchVersion: "3.0-starter",
    userContext: userContextOf(request),
  };
}
