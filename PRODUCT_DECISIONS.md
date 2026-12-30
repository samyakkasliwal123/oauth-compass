# OAuth Compass — Product Decisions Document

**Role:** Associate Product Manager (Developer-Focused SaaS Take-Home Assessment)  
**Date:** October 28, 2026 (updated December 30, 2026)  
**Product:** OAuth Compass (A Research-Backed OAuth Setup Assistant)

---

## 1. Executive Summary & Problem Framing

Developers building autonomous AI agents frequently need to connect to third-party SaaS services (Slack, Notion, Google Drive, HubSpot) so their agents can read messages, search files, query CRM pipelines, or write summaries. 

However, registering a custom OAuth 2.0 application with these providers is filled with hidden friction:
1. **Unclear Architecture Decisions:** Developers do not know whether they actually need a custom developer-console application or if they can leverage a managed OAuth provider (like Composio Managed Auth).
2. **Conflated Time Horizons:** Providers either hide or obscure approval delays. A developer might finish the code in 20 minutes, only to learn that reading a whole Google Drive needs a review of several weeks and may need a yearly security assessment.
3. **Ambiguous Agent vs Human Boundaries:** Many tools unrealistically promise that AI agents can "do everything", whereas legal terms acceptance, domain verification in Search Console, and secret retrieval strictly require human intervention.
4. **Outdated Documentation & Link Rot:** Developer documentation moves frequently (e.g. HubSpot restructuring its developer portal), leading to broken URLs and invalid instructions.

**OAuth Compass** solves this by providing a developer-first dashboard that audits provider requirements, evaluates managed auth feasibility, separates active effort from external queues, and delivers actionable, evidence-backed checklists.

---

## 2. Target Personas

| Persona | Primary Goal | Critical Pain Point | How OAuth Compass Solves It |
| :--- | :--- | :--- | :--- |
| **AI Agent Engineer** | Connect an LLM agent to external tools with minimal friction. | Scope confusion (e.g. SIWS conflicts in Slack, page-picker drops in Notion). | Curated, least-privilege scope taxonomy and automated blocker remedies. |
| **Founding Full-Stack Dev** | Ship MVP integrations fast to close enterprise pilot deals. | Unclear turnaround time for app approval and domain verification. | Transparent effort vs approval wait-time model (Same-day vs Multi-week). |
| **Infosec / Compliance Lead** | Ensure third-party access follows the principle of least privilege. | Over-privileged scopes triggering security audits and data liability. | Explicit warning against restricted scopes (e.g. `drive.file` vs `drive`). |

---

## 3. Product Principles

1. **Evidence before AI output:** Never invent a turnaround time or claim to have verified an official source when that did not happen. If an approval time is unconfirmed, mark it explicitly as *"Not publicly confirmed; confirm with provider"*.
2. **Distinct Time Concepts:** Hands-on developer effort (often 15–30 minutes) must never be mixed with outside review queues, which can last weeks.
3. **Pragmatic Automation (Honest Agent Boundaries):** Categorize every step into one of three explicit states:
   - `Agent can perform` (e.g., draft code, generate URL, validate schema)
   - `Agent can assist; developer must confirm` (e.g., recommend scopes, test TLS)
   - `Developer must perform` (e.g., accept legal terms, create console credentials, Search Console verification)
4. **Security by Default (SSRF Guarding):** User-supplied URLs for unfamiliar apps are strictly sanitized at the input boundary, blocking loopback, RFC 1918 private IPs, and cloud metadata endpoints (`169.254.169.254`).

---

## 4. Architecture & Technical Trade-Offs

| Decision | Selected Option | Considered Alternative | Trade-Off & Rationale |
| :--- | :--- | :--- | :--- |
| **Frontend Framework** | Next.js 16 (App Router, Tailwind CSS) | Single Page React App (Vite) | Checked guides are pre-built pages that load fast and can be found by search engines, and the API lives in the same project. |
| **Persistence Layer** | Links that contain the guide, plus an optional database | File on the server (used in the first version) | Cloud servers do not keep files, so saved guides and their links would vanish. A link that carries its own guide always works. Adding a database gives shorter links. |
| **Research Engine** | Search, then AI, then server-side checks | Pure LLM prompting | A model alone can invent links and waiting times. The server compares each claim with the pages it retrieved and lowers the label when they do not match. |
| **State Persistence** | LocalStorage with User Notice | User Auth / Accounts | Adding user accounts introduces unnecessary signup barriers. Storing checklist progress in localStorage gives instant utility while keeping the tool completely friction-free. |

---

## 5. Effort and Wait-Time Model

To help product teams plan release cycles accurately, OAuth Compass models time in three dimensions:
```
Total Elapsed Time = Active Developer Effort + External Approval Delay + Rework Buffer
```
* **Active Effort:** Hands-on time spent in consoles and editors (e.g. 15–30 mins for Slack, 20–35 mins for HubSpot).
* **External Waiting Time:** 
  - **Instant (0 days):** Private app installations, direct install links with workspace admin consent (Slack internal, Notion public link, HubSpot direct install).
  - **Testing Mode (0 days):** Up to 100 registered test accounts in Google Cloud Console.
  - **Google brand verification (2–3 business days):** the usual step for `drive.file`, which is non-sensitive. Sensitive scopes can take up to 10 days.
  - **Google restricted scopes (several weeks):** full Drive access. Also needs a yearly security assessment if the data passes through your servers. Google publishes no price.
  - **Public marketplace listing:** Slack up to 10 business days plus up to 10 weeks; Notion replies in 5–10 business days; HubSpot up to about 60 days.

---

## 6. Known Limitations

1. **Provider Console UI Updates:** Major SaaS providers periodically redesign their developer settings dashboards; screenshot references may differ slightly from live portals over time.
2. **Security assessment cost:** Google does not publish it, so we do not quote a figure.
3. **Rate Limits & Tier Gating:** Certain providers (e.g., HubSpot Custom Objects) gate OAuth scopes behind enterprise tiers, which cannot be programmatically detected without customer portal access.

---

## 7. Roadmap: Next 3 High-Impact Priorities

1. **Automated Console CLI Generator (`agy oauth init`):** Provide a single CLI command that scaffolds local callback routes, generates `.env` files with redirect URI templates, and runs pre-flight TLS validation.
2. **Composio 1-Click Hosted Connect Embed:** Allow developers to immediately test the connection using a live Composio Connect Link directly inside OAuth Compass.
3. **Live Webhook & Event Subscription Guide:** Expand beyond authorization to detail event subscription setup (e.g., Slack Event API request verification and Notion webhook triggers).
