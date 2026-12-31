# CanSpend (working name)

Canadian budgeting and benefits site. The full spec is `docs/SPEC.md`; status and decisions are in `docs/PROGRESS.md`.

## Commands
- `npm run check`: typecheck, lint, tests and data validation, run in parallel. Must pass before a commit.
- `npm run e2e`: builds the site and runs browser and accessibility tests.
- `BASE_PATH=/canspend npm run build:pages`, then `npm run e2e:pages`: builds and tests the plain files for GitHub Pages.
- `npm run dev`: local site at http://localhost:3000.
- Node is in `~/.local/node/bin`. If `node` is not found, add that folder to `PATH`.

## Rules
- Never write a rate, threshold, amount, date or eligibility rule from memory. Record an official source URL and the date checked, or mark it unverified and leave it unpublished.
- Money is integer cents; rates are decimal strings. Engines in `packages/` are pure: pass in the date and data.
- No language model calculates or explains a user's result at runtime.
- Never weaken a test to make it pass.
- Never request or store a SIN, CRA login or bank login. Never log profile or budget data.
- Say "likely eligible", never "you qualify".
- All user-facing text needs English and French, in `apps/web/lib/i18n.ts`.
- Do not use Next.js middleware/proxy for personal data: on Vercel it runs outside Canada.
- Add an administrator to `data/official-hosts.json` only with the government page that names it.
- If a government site blocks automated access, do not work around it. List the page in `docs/PROGRESS.md`.
- Update `docs/threat-model.md` when a data flow is added.
- Ask the owner before spending money, publishing or deploying. Decide other choices and record them.
- Import local files with the `.ts` extension: Node runs the scripts directly. TypeScript stays on 6 until typescript-eslint supports 7.
