import {
  AppCategory,
  DifficultyRating,
  FactualClaim,
  OAuthGuide,
  SetupStep,
  SourceCitation,
} from "@/types/guide";

/**
 * Shorter guides for well-known apps, checked against the linked pages on CHECKED.
 */
const CHECKED = "2026-12-30";

interface Reference {
  slug: string;
  appName: string;
  providerName: string;
  websiteUrl: string;
  category: AppCategory;
  difficulty: DifficultyRating;
  summary: string;
  overview: string;
  minutes: [number, number];
  wait: OAuthGuide["externalWaitTime"];
  /** Only set when Composio's own page says a managed app exists. */
  managedUrl?: string;
  console: { name: string; url?: string; path: string[] };
  authorizeUrl: string;
  tokenUrl: string;
  tokenNote: string;
  redirectRules: string[];
  redirectNote: string;
  localhostHttp: boolean;
  scopes: OAuthGuide["scopeGuidance"]["scopes"];
  scopeAdvice: string;
  blockers: OAuthGuide["commonBlockers"];
  production: string;
  limits?: string;
  sources: { title: string; url: string; supports: string[]; secondary?: boolean }[];
  /** [claim, index into sources] */
  claims: [string, number][];
  openQuestions: string[];
  /** Label for the setup steps, when the linked pages do not cover every detail. */
  stepStatus?: "verified" | "likely";
}

function buildReferenceGuide(r: Reference): OAuthGuide {
  const managed = Boolean(r.managedUrl);
  const sources: SourceCitation[] = [
    ...r.sources,
    ...(r.managedUrl
      ? [{ title: `${r.appName} toolkit - Composio Docs`, url: r.managedUrl, supports: ["Composio-managed OAuth is available"], secondary: true }]
      : []),
  ].map((s, i) => ({
    id: `${r.slug}-source-${i + 1}`,
    title: s.title,
    url: s.url,
    sourceType: s.secondary ? "credible_secondary" : "official_docs",
    lastCheckedDate: CHECKED,
    claimsSupported: s.supports,
  }));

  const claims: FactualClaim[] = r.claims.map(([claim, source], i) => ({
    id: `${r.slug}-claim-${i + 1}`,
    claim,
    sourceUrl: r.sources[source].url,
    sourceTitle: r.sources[source].title,
    sourceType: "official_docs",
    verificationStatus: "verified",
    confidence: "high",
    isDirectlySupported: true,
  }));

  const steps: SetupStep[] = [
    {
      id: "step-1",
      order: 1,
      title: `Register an app with ${r.appName}`,
      whatToDo: `Open ${r.console.name} and go to ${r.console.path.join(" > ")}. Enter your app name and save.`,
      whyItMatters: "This creates the client ID and client secret your server needs.",
      whereToDo: r.console.name,
      whereUrl: r.console.url,
      informationNeeded: ["App name", `${r.appName} account with the right to create apps`],
      howToVerifyComplete: "The app page shows a client ID.",
      failureRemedies: "If you cannot see the page, ask an admin of the account for access.",
      responsibility: "developer-must-perform",
      responsibilityReason: "It needs your own sign-in and creates a secret.",
      safeCheckAvailable: false,
      evidenceStatus: r.stepStatus ?? "verified",
    },
    {
      id: "step-2",
      order: 2,
      title: "Add your callback address",
      whatToDo: `Add your callback address, for example \`https://yourapp.com/api/auth/${r.slug}/callback\`. ${r.redirectNote}`,
      whyItMatters: `${r.appName} sends the approval code only to addresses you registered.`,
      whereToDo: `${r.console.name}, in your app's settings`,
      informationNeeded: ["Callback address"],
      howToVerifyComplete: "The address is saved in the app settings.",
      failureRemedies: "Compare the saved address with the one in your code, character by character.",
      responsibility: "agent-assists",
      responsibilityReason: "An agent can check the format; you paste it in.",
      safeCheckAvailable: true,
      safeCheckDescription: "Check the address format",
      evidenceStatus: r.stepStatus ?? "verified",
    },
    {
      id: "step-3",
      order: 3,
      title: "Pick the smallest set of scopes",
      whatToDo: `Choose only the scopes your agent needs. ${r.scopeAdvice}`,
      whyItMatters: "Fewer permissions mean less risk and an easier yes from users.",
      whereToDo: "Your authorization link",
      informationNeeded: ["The actions your agent performs"],
      howToVerifyComplete: "Each scope maps to an action your agent performs.",
      failureRemedies: "If a call fails with a permission error, add only the scope that call needs.",
      responsibility: "agent-assists",
      responsibilityReason: "An agent can propose the list; you confirm it.",
      safeCheckAvailable: false,
      evidenceStatus: r.stepStatus ?? "verified",
    },
    {
      id: "step-4",
      order: 4,
      title: "Exchange the code for tokens",
      whatToDo: `Send users to \`${r.authorizeUrl}\` with a random \`state\` value. On your server, exchange the returned code at \`${r.tokenUrl}\`.`,
      whyItMatters: `Checking \`state\` blocks forged sign-ins. ${r.tokenNote}`,
      whereToDo: "Your application server",
      informationNeeded: ["Client ID", "Client secret", "Callback address"],
      howToVerifyComplete: "A test account connects and one simple API call succeeds.",
      failureRemedies: "Check the callback address matches and the code has not expired or been used already.",
      responsibility: "agent-can-perform",
      responsibilityReason: "This is ordinary server code that an agent can write and test.",
      safeCheckAvailable: true,
      safeCheckDescription: "Test with a mock response",
      evidenceStatus: r.stepStatus ?? "verified",
    },
  ];

  return {
    id: r.slug,
    slug: r.slug,
    appName: r.appName,
    providerName: r.providerName,
    websiteUrl: r.websiteUrl,
    category: r.category,
    shortDescription: r.summary,
    overview: r.overview,
    intendedUseCase: `Connect an AI agent to ${r.appName}.`,
    unresolvedQuestions: r.openQuestions,
    overallConfidence: r.stepStatus === "likely" ? "medium" : "high",
    difficulty: r.difficulty,
    difficultyExplanation: {
      stepCountScore: "Low",
      scopeComplexity: r.scopes.length > 3 ? "Granular" : "Simple",
      documentationClarity: "Good",
      externalApprovalRequired: false,
      overallSummary: r.summary,
    },
    prerequisites: [
      {
        title: `${r.appName} account`,
        description: "With permission to create apps.",
        isMandatory: true,
      },
      {
        title: "Callback address",
        description: "A page on your server that receives the approval code.",
        isMandatory: true,
      },
    ],
    activeEffortMinutes: {
      min: r.minutes[0],
      max: r.minutes[1],
      displayString: `${r.minutes[0]} - ${r.minutes[1]} mins (our estimate)`,
      developerTasksSummary: "Registering the app, setting the callback address, choosing scopes and testing one sign-in.",
    },
    externalWaitTime: r.wait,
    managedAuth: {
      isAvailable: managed,
      provider: managed ? "Composio" : "None",
      summary: managed
        ? `Composio offers a managed OAuth app for ${r.appName}, so you can connect users without registering your own.`
        : `We could not confirm a managed OAuth app for ${r.appName}.`,
      recommendation: managed
        ? "Use the managed app to start quickly. Register your own when you need your name on the consent screen or your own rate limits."
        : "Check Composio's toolkit catalogue, or register your own app using the checklist.",
      tradeoffs: {
        pros: ["No app registration", "Tokens are stored and refreshed for you"],
        cons: ["The consent screen may show another company's name", "Rate limits are shared"],
        whenToUseCustom: ["You need your own name on the consent screen", "You need custom scopes or your own rate limits"],
      },
    },
    steps,
    consoleNavigation: {
      consoleName: r.console.name,
      directUrl: r.console.url,
      navigationPath: r.console.path,
      keyFields: [
        {
          fieldName: "Callback address",
          description: "Where users return after approving access.",
          formatRule: r.redirectRules[0],
          example: `https://yourapp.com/api/auth/${r.slug}/callback`,
        },
      ],
    },
    redirectUriRules: {
      rules: r.redirectRules,
      allowedProtocols: r.localhostHttp ? ["https:", "http: (localhost only)"] : ["https:"],
      wildcardAllowed: false,
      ipAddressesAllowed: false,
      notes: r.redirectNote,
    },
    scopeGuidance: { scopes: r.scopes, principleExplanation: r.scopeAdvice },
    testingVsProduction: {
      testingNotes: "Test with a separate account or workspace that holds no real data.",
      productionNotes: r.production,
      userCapsOrLimits: r.limits,
    },
    commonBlockers: r.blockers,
    sources,
    claims,
    isSeeded: true,
    generatedAt: `${CHECKED}T10:00:00Z`,
    lastUpdated: `${CHECKED}T10:00:00Z`,
    researchVersion: "2.0-curated",
  };
}

const NO_REVIEW_FOUND = (appName: string): OAuthGuide["externalWaitTime"] => ({
  status: "unknown",
  bestCaseDays: null,
  typicalDays: null,
  extendedDays: null,
  summary: "No review step is mentioned in the official setup guide.",
  explanation: `${appName}'s OAuth guide describes no approval step for direct installs. We mark this as unconfirmed because it does not say so outright.`,
  conditions: [],
});

const REFERENCES: Reference[] = [
  {
    slug: "github",
    appName: "GitHub",
    providerName: "GitHub, Inc.",
    websiteUrl: "https://github.com",
    category: "Developer Tools",
    difficulty: "Easy",
    summary: "Quick to register, but its OAuth scopes are broad, so consider a GitHub App.",
    overview:
      "GitHub OAuth apps are quick to set up. Their scopes are broad: `repo` grants full access to public and private repositories. GitHub suggests building a GitHub App instead when you want finer control.",
    minutes: [10, 20],
    wait: NO_REVIEW_FOUND("GitHub"),
    managedUrl: "https://docs.composio.dev/toolkits/github",
    console: {
      name: "GitHub settings",
      url: "https://github.com/settings/developers",
      path: ["Developer settings", "OAuth Apps", "New OAuth App"],
    },
    authorizeUrl: "https://github.com/login/oauth/authorize",
    tokenUrl: "https://github.com/login/oauth/access_token",
    tokenNote: "The code expires after 10 minutes.",
    redirectRules: [
      "Must exactly match the callback URL in the app settings, unless wildcard matching is on.",
      "Loopback addresses can use a different port. GitHub recommends 127.0.0.1 over localhost.",
    ],
    redirectNote: "GitHub warns that wildcard matching can expose your app to security risks.",
    localhostHttp: true,
    scopes: [
      { name: "read:user", type: "standard", description: "Read a user's profile data.", riskLevel: "low" },
      { name: "public_repo", type: "standard", description: "Read and write access to public repositories.", riskLevel: "medium" },
      {
        name: "repo",
        type: "standard",
        description: "Full access to public and private repositories.",
        riskLevel: "high",
        leastPrivilegeAlternative: "A GitHub App with only the permissions you need.",
      },
    ],
    scopeAdvice: "Avoid `repo` if you can. A GitHub App lets you ask for much narrower permissions.",
    blockers: [
      {
        issue: "Older connections stop working",
        symptoms: "A token that used to work is suddenly rejected.",
        cause: "GitHub keeps up to 10 tokens per user, app and scope combination, then revokes older ones.",
        remedy: "Reuse the stored token instead of asking the user to sign in each time.",
        agentAssistance: "An agent can add token storage and reuse.",
      },
    ],
    production: "Turn on PKCE with the S256 method; GitHub does not support the plain method.",
    limits: "Up to 10 tokens per user, app and scope combination.",
    sources: [
      {
        title: "Authorizing OAuth apps - GitHub Docs",
        url: "https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/authorizing-oauth-apps",
        supports: ["Endpoints", "Callback rules", "PKCE", "Token limits"],
      },
      {
        title: "Scopes for OAuth apps - GitHub Docs",
        url: "https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/scopes-for-oauth-apps",
        supports: ["Scope meanings", "GitHub App suggestion"],
      },
    ],
    claims: [
      ["The temporary authorization code expires after 10 minutes.", 0],
      ["The `repo` scope grants full access to public and private repositories.", 1],
      ["GitHub suggests considering a GitHub App, which uses fine-grained permissions, instead of an OAuth app.", 1],
    ],
    openQuestions: ["Does the organisation you are connecting restrict third-party OAuth apps? Its owner may need to approve yours."],
  },
  {
    slug: "linear",
    appName: "Linear",
    providerName: "Linear Orbit, Inc.",
    websiteUrl: "https://linear.app",
    category: "Productivity",
    difficulty: "Easy",
    summary: "A short setup with narrow scopes. Plan for access tokens that last 24 hours.",
    overview:
      "Linear has a clear OAuth 2.0 setup with narrow scopes such as `issues:create`. It can also act as the app itself instead of as a user, which suits AI agents.",
    minutes: [10, 20],
    wait: NO_REVIEW_FOUND("Linear"),
    console: {
      name: "Linear settings",
      url: "https://linear.app/settings/api/applications/new",
      path: ["API", "Applications", "New"],
    },
    authorizeUrl: "https://linear.app/oauth/authorize",
    tokenUrl: "https://api.linear.app/oauth/token",
    tokenNote: "Access tokens last 24 hours by default, and refresh tokens expire after 30 days.",
    redirectRules: [
      "Register the callback addresses when you create the app.",
      "Send the same address again when you exchange the code.",
    ],
    redirectNote: "Linear's guide does not say whether plain HTTP is accepted, so use HTTPS.",
    localhostHttp: false,
    scopes: [
      { name: "read", type: "standard", description: "Read access to the user's account. Always included.", riskLevel: "low" },
      { name: "issues:create", type: "standard", description: "Create and update issues and attachments.", riskLevel: "low" },
      { name: "comments:create", type: "standard", description: "Create comments.", riskLevel: "low" },
      {
        name: "write",
        type: "standard",
        description: "Write access to the user's account.",
        riskLevel: "medium",
        leastPrivilegeAlternative: "`issues:create` or `comments:create`",
      },
      {
        name: "admin",
        type: "sensitive",
        description: "Access to admin-level endpoints.",
        riskLevel: "high",
        leastPrivilegeAlternative: "Leave this out unless you truly need it.",
      },
    ],
    scopeAdvice: "Use `issues:create` or `comments:create` instead of `write` when that is enough.",
    blockers: [
      {
        issue: "Connection stops after a day",
        symptoms: "API calls fail about 24 hours after the user connected.",
        cause: "The access token expired and was not refreshed.",
        remedy: "Refresh before it expires and store the new refresh token each time.",
        agentAssistance: "An agent can write the refresh routine.",
      },
    ],
    production: "Linear recommends a dedicated workspace for managing the app, because every admin there gets access to it.",
    sources: [
      {
        title: "OAuth 2.0 authentication - Linear Developers",
        url: "https://linear.app/developers/oauth-2-0-authentication",
        supports: ["Endpoints", "Scopes", "Token lifetimes"],
      },
    ],
    claims: [
      ["Access tokens last 24 hours by default, and refresh tokens expire 30 days after they are issued.", 0],
      ["The `read` scope is always present, and `issues:create` allows creating and updating issues.", 0],
      ["Linear supports PKCE and recommends sending a `state` value.", 0],
    ],
    openQuestions: ["Does Linear review apps before they are listed in its integrations directory, and how long does that take?"],
  },
  {
    slug: "discord",
    appName: "Discord",
    providerName: "Discord Inc.",
    websiteUrl: "https://discord.com",
    category: "Communication",
    difficulty: "Moderate",
    summary: "Easy to start. Verification and message access need planning as the bot grows.",
    overview:
      "Most Discord agents run as a bot that a server admin adds. Reading message text needs the Message Content intent, which you switch on in the Developer Portal. Larger apps must apply to keep it.",
    minutes: [15, 30],
    wait: {
      status: "instant",
      bestCaseDays: 0,
      typicalDays: 0,
      extendedDays: null,
      summary: "Instant for small bots; verification is required for 100 or more servers.",
      explanation: "You can add a new bot to servers straight away. We found no current official figure for how long verification takes.",
      conditions: [
        "0 days: bots in fewer than 100 servers.",
        "Verification: required for apps in 100 or more servers.",
        "Extra review: needed for privileged intents once an app reaches 10,000 users.",
      ],
    },
    console: {
      name: "Discord Developer Portal",
      url: "https://discord.com/developers/applications",
      path: ["Applications", "Your app", "OAuth2"],
    },
    authorizeUrl: "https://discord.com/oauth2/authorize",
    tokenUrl: "https://discord.com/api/oauth2/token",
    tokenNote: "The callback address must match the one used in the first request.",
    redirectRules: [
      "Must be an address you registered in the Developer Portal.",
      "The token request must use the same address as the authorization request.",
    ],
    redirectNote: "Discord's guide does not say whether plain HTTP is accepted, so use HTTPS.",
    localhostHttp: false,
    scopes: [
      { name: "identify", type: "user", description: "Read basic user info, without email.", riskLevel: "low" },
      { name: "guilds", type: "user", description: "List the servers a user belongs to.", riskLevel: "low" },
      { name: "bot", type: "bot", description: "Add your bot to a server the user chooses.", riskLevel: "medium" },
    ],
    scopeAdvice: "Use `bot` for server agents. Do not use `messages.read`: it is only for local RPC access and is not open to all apps.",
    blockers: [
      {
        issue: "Message text is empty",
        symptoms: "The bot receives events, but the message content is missing.",
        cause: "The Message Content intent is not switched on.",
        remedy: "Switch it on in the Developer Portal. Apps with 10,000 or more users must apply for access.",
        agentAssistance: "An agent can check which intents the code asks for.",
      },
    ],
    production: "Plan for verification before you reach 100 servers, and for intent review before 10,000 users.",
    limits: "Verification at 100 servers; privileged intent review at 10,000 users.",
    sources: [
      {
        title: "OAuth2 - Discord Developer Docs",
        url: "https://docs.discord.com/developers/topics/oauth2",
        supports: ["Endpoints", "Scopes", "Callback rules"],
      },
      {
        title: "Gateway - Discord Developer Docs",
        url: "https://docs.discord.com/developers/events/gateway",
        supports: ["Privileged intents", "Verification at 100 servers"],
      },
      {
        title: "Changes to Privileged Intent Access - Discord Support",
        url: "https://support-dev.discord.com/hc/en-us/articles/40281523410967-Changes-to-Privileged-Intent-Access-for-Discord-Apps",
        supports: ["10,000-user threshold"],
      },
    ],
    claims: [
      ["The `messages.read` scope is for local RPC server access and is not available to all apps.", 0],
      ["Verification is required for apps in 100 or more servers.", 1],
      ["Apps that reach 10,000 users must apply to keep access to privileged intents.", 2],
    ],
    openQuestions: ["How long does Discord's app verification take at the moment?"],
  },
  {
    slug: "salesforce",
    stepStatus: "likely",
    appName: "Salesforce",
    providerName: "Salesforce, Inc.",
    websiteUrl: "https://www.salesforce.com",
    category: "CRM & Sales",
    difficulty: "Complex",
    summary: "Create an External Client App. New Connected Apps have been off by default since Spring '26.",
    overview:
      "Many Salesforce tutorials still describe Connected Apps. Since the Spring '26 release, creating new ones is switched off by default, and Salesforce recommends External Client Apps instead. Existing Connected Apps keep working.",
    minutes: [30, 60],
    wait: {
      status: "unknown",
      bestCaseDays: null,
      typicalDays: null,
      extendedDays: null,
      summary: "Not confirmed for a public marketplace listing.",
      explanation: "An app for your own Salesforce org is controlled by your own admin. We have not confirmed current review times for a public listing.",
      conditions: [],
    },
    managedUrl: "https://docs.composio.dev/toolkits/salesforce",
    console: {
      name: "Salesforce Setup",
      path: ["Setup", "App Manager", "New External Client App"],
    },
    authorizeUrl: "https://login.salesforce.com/services/oauth2/authorize",
    tokenUrl: "https://login.salesforce.com/services/oauth2/token",
    tokenNote: "Sandboxes use test.salesforce.com instead of login.salesforce.com.",
    redirectRules: ["Register the exact callback address in the External Client App."],
    redirectNote: "We have not confirmed Salesforce's rule for plain HTTP on localhost, so use HTTPS.",
    localhostHttp: false,
    scopes: [
      { name: "api", type: "standard", description: "Use the Salesforce APIs as the connected user.", riskLevel: "high" },
      { name: "refresh_token", type: "standard", description: "Stay connected when the user is away.", riskLevel: "medium" },
    ],
    scopeAdvice: "`api` gives the app the same reach as the user who connects, so connect with a limited integration user.",
    blockers: [
      {
        issue: "No button to create a Connected App",
        symptoms: "The option described in a tutorial is missing or blocked.",
        cause: "Creating Connected Apps is restricted by default since Spring '26.",
        remedy: "Create an External Client App instead. Salesforce Support can re-enable Connected Apps if you must have one.",
        agentAssistance: "An agent can adapt older setup instructions to External Client Apps.",
      },
    ],
    production: "Ask the Salesforce admin of each customer to approve the app before rollout.",
    sources: [
      {
        title: "Connected Apps - Salesforce Developers",
        url: "https://developer.salesforce.com/docs/atlas.en-us.packagingGuide.meta/packagingGuide/connected_apps.htm",
        supports: ["External Client Apps recommended", "Existing Connected Apps keep working"],
      },
      {
        title: "Spring '26 release highlights - Salesforce",
        url: "https://www.salesforce.com/blog/spring-26-release-architect-highlights/",
        supports: ["Connected App creation restricted by default"],
      },
    ],
    claims: [
      ["Since Spring '26, creating Connected Apps is restricted by default.", 1],
      ["Existing Connected Apps can still be used, but Salesforce recommends External Client Apps.", 0],
    ],
    openQuestions: [
      "How long does Salesforce's security review take for a public listing, and what does it cost?",
      "Which exact scopes does your goal need? Confirm the names in your app's settings.",
    ],
  },
];

export const REFERENCE_GUIDES: OAuthGuide[] = REFERENCES.map(buildReferenceGuide);
