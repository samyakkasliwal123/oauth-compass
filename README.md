# OAuth Compass

OAuth Compass shows developers what it takes to connect an AI agent to another app: the setup steps, how long they take, how long approval takes, and who has to do each step.

**Live demo:** https://oauth-compass-xi.vercel.app

## What it does

- **Eight checked guides:** Slack, Notion, Google Drive, HubSpot, GitHub, Linear, Discord and Salesforce. Each lists its sources and the date they were checked.
- **Guides for other apps:** enter an app, its website and your agent's goal. OAuth Compass looks for official documentation and builds a checklist.
- **Two separate times:** hands-on setup time and waiting time for approval are never mixed.
- **Clear responsibility:** every step says whether an agent can do it, an agent can help, or a developer must do it.
- **Honest labels:** claims are marked verified, likely, inferred or unknown, and open questions are listed.
- **Sharing:** link, Markdown download, or print to PDF. No account needed.

## How a new guide is made

```mermaid
flowchart TD
    Form["Form: app, website, goal, audience, branding"] --> Guard["Check the address is public"]
    Guard --> Known{"One of the 8 checked apps?"}
    Known -->|Yes| Tailor["Fit the checked guide to the goal"]
    Known -->|No| Find["Find documentation: Tavily search, or the provider's own site"]
    Find --> AI{"Gemini key set and pages found?"}
    AI -->|Yes| Gemini["Gemini drafts the guide"]
    Gemini --> Check["Server checks structure, links and evidence labels"]
    AI -->|No| Starter["Labelled starter guide"]
    Check -->|Not usable| Starter
    Check --> Save["Short link with a database, or a link that contains the guide"]
    Starter --> Save
    Tailor --> Save
```

The AI does not get the last word on evidence. After Gemini answers, the server:

- marks a claim unknown if its page was not among the pages retrieved
- lowers "verified" to "likely" if the page is not on the provider's own site
- removes setup links that point away from the provider and its sources
- sets the name, dates and ID itself.

If Gemini's main model is slow or overloaded, faster models are tried and the first good answer is used. Guides with fewer than three steps are rejected.

This reduces made-up facts but cannot rule them out, so generated guides say they have not been reviewed.

## Run it locally

You need Node.js 22.12 or newer.

```bash
git clone https://github.com/samyakkasliwal123/oauth-compass.git
cd oauth-compass
npm install
npm run dev
```

Open http://localhost:3000. No keys are needed.

### Optional settings

Copy `.env.example` to `.env.local`, or add these in Vercel under Settings > Environment Variables.

| Setting | What it adds |
| --- | --- |
| `GEMINI_API_KEY` | Full AI-written guides for unknown apps |
| `TAVILY_API_KEY` | Web search for documentation, instead of only checking the provider's site |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | Short links and a rate limit shared across servers (Upstash Redis) |
| `LLM_MODEL` | A different Gemini model |

`LLM_API_KEY` from earlier versions still works as the Gemini key.

## Checks

```bash
npm run check   # lint, types, tests and production build
```

GitHub runs the same checks on every pull request and on `main`.

## Safety

- The server refuses private and internal addresses. It checks the resolved IP address when it connects, and again on every redirect.
- Only `http` and `https` links are accepted, including inside shared guides.
- Each visitor can make eight guides every ten minutes. Without a database this limit is per server, so it is approximate.
- The app never asks for client secrets.

## Known limits

- Providers change their rules. Check the dates and sources on each guide.
- Generated guides are kept in a database only if you connect one. Otherwise the link itself holds the guide.
- "Report issue" opens a pre-filled GitHub issue, so it needs a GitHub account.

## Built with

Next.js 16, React 19, TypeScript, Tailwind CSS, Zod and Vitest.

See [PRODUCT_DECISIONS.md](./PRODUCT_DECISIONS.md) for the product thinking and [RESEARCH_AUDIT.md](./RESEARCH_AUDIT.md) for how the facts were checked.
