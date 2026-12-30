# Progress

## Status

| Phase | Status |
|---|---|
| 1. Foundation | Built locally; waiting on owner accounts for CI and the preview deployment |
| 2. Tax engine | Next |
| 3 to 14 | Not started |

## Decisions

On 2026-12-30 the owner asked the lead engineer to make all decisions. Spending, publishing and the sign-offs the spec reserves for the owner still need the owner.

| Decision | Choice | Reason |
|---|---|---|
| Product name | "CanSpend" (working name, suggested by the owner) | Stored only in `apps/web/lib/product.ts`. One web search on 2026-12-30 found no app with this name; that is not a trademark or domain check |
| Monthly hosting budget | $0 until Phase 5, then about US$45 to $55 | Vercel Pro $20 and Supabase Pro $25, plus about $10 for a second database project. Prices read 2026-12-30. Needs owner approval before any purchase |
| Free or paid | Free through the beta; decide before launch | |
| Free forever if a paid plan is added | Tax results, benefit matching and all claim steps | These serve the product's main goal |
| Quick estimate without an account | Yes, in the browser only | Nothing is sent to the server |
| Hosting | Vercel `yul1` and Supabase `ca-central-1`, provisional | Both list Canadian regions. Code stays portable (plain Postgres, no provider-only features) |
| Languages | `/en` and `/fr` pages with a typed text file, no library | A missing translation fails the typecheck |
| Extra package | `packages/data-schema` | Scripts, engines and the site share one definition of the data |
| Runtime | Node 26 LTS, TypeScript 6 | typescript-eslint does not support TypeScript 7 yet |

## Owner tasks

1. Create a free GitHub account and a private repository, so CI can run.
2. Create a free Vercel account, for the preview. Before relying on the free plan, confirm its terms allow this project.
3. Before Phase 5: get written confirmation from Supabase that backups stay in Canada, and from Vercel about where logs and cached data are stored.

## Open questions

- Before launch, check the name "CanSpend" for trademarks and an available domain.
- Supabase marks passkeys as experimental. Recheck in Phase 5, or use another sign-in tool.
- Automatic failover on Vercel can move functions outside Canada. Confirm it can be turned off.
- `data/official-hosts.json` lists government domains that were not each checked against a government page. Confirm each when its jurisdiction is researched.

## Pages for the owner to check

- Revenu Québec guide TP-1015.F-V: https://www.revenuquebec.ca/en/online-services/forms-and-publications/current-details/tp-1015.f-v/ (refused automated access with error 403 on 2026-12-30).

## Suggestions outside the spec

None yet.
