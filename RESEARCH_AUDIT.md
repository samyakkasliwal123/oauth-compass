# Research audit

Facts last checked: 30 December 2026. First version: 27 October 2026.

## Method

1. Use the provider's own documentation first.
2. Mark a claim "verified" only if an official page states it.
3. Use other sources only for estimates, and label them "likely".
4. If no source states a fact, say it is unconfirmed.

Everything here comes from reading documentation. We did not register real apps or submit any for review.

## Corrections made in December 2026

| App | The October version said | The source says |
| --- | --- | --- |
| Google Drive | `drive.file` is a sensitive scope needing a 3-7 day review and a video | It is [non-sensitive](https://developers.google.com/workspace/drive/api/guides/api-specific-auth) and needs only basic verification |
| Google Drive | Security assessments cost $1,500-$15,000 | Google [publishes no price](https://developers.google.com/identity/protocols/oauth2/production-readiness/restricted-scope-verification). The figure was removed |
| Google Drive | Nothing about sign-ins expiring in Testing mode | They [expire after 7 days](https://support.google.com/cloud/answer/15549945) |
| Slack | Marketplace review takes 1-3 weeks | [Up to 10 business days, then up to 10 weeks](https://docs.slack.dev/slack-marketplace/slack-marketplace-review-guide) |
| Slack | Plain HTTP works on localhost | The guide says redirect addresses [must use HTTPS](https://docs.slack.dev/authentication/installing-with-oauth/) |
| Notion | Use version header `2022-06-28` | The current example is [`2026-03-11`](https://developers.notion.com/guides/get-started/authorization) |
| Notion | An internal connection can be made public later | The installation scope [cannot be changed](https://developers.notion.com/guides/connections-and-tokens/public-integrations/marketplace-listing) |
| HubSpot | Listing review takes 5-10 business days | Review and feedback should take [no more than 60 days](https://developers.hubspot.com/docs/apps/developer-platform/list-apps/listing-your-app/app-marketplace-listing-requirements) |
| HubSpot | Use the v3 token endpoint | The latest reference uses [`/oauth/2026-09/token`](https://developers.hubspot.com/docs/api-reference/latest/authentication/manage-oauth-tokens) |
| Discord | `messages.read` lets a bot read messages | It is [only for local RPC access](https://docs.discord.com/developers/topics/oauth2) |
| Salesforce | Create a Connected App | Creating them is [restricted by default since Spring '26](https://www.salesforce.com/blog/spring-26-release-architect-highlights/). Use an External Client App |

## Still unconfirmed

- **Google:** the exact time for restricted scopes. Google says "several weeks"; six weeks is an [outside estimate](https://workos.com/blog/oauth-app-approval-slack-microsoft-atlassian).
- **HubSpot:** whether unlisted apps have an install limit.
- **Discord:** current verification times.
- **Salesforce:** listing review time and cost. Its setup steps are marked "likely".
- **Linear and Discord:** whether Composio offers a managed OAuth app.
- **All apps:** hands-on times are our own estimates.
