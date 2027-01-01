# Threat model

Target: OWASP ASVS Level 2 (current version). Last updated: 2026-12-30 (browser-only app). Update this file whenever a phase adds a data flow.

## What exists today

A static bilingual site, public tax and program data files, and build tooling. There are no accounts, cookies, database or analytics. People type income, family, health and budget details into the app. These stay in their own browser (`localStorage`, key `canspend`) and the server never receives them. The teen page keeps nothing at all.

| Data flow | Contains | Protection |
|---|---|---|
| Visitor to website host | IP address and browser headers, as with any site | HTTPS, security headers, no third-party requests (tested) |
| Form to the browser's own storage | All answers, budget, imported transactions, claim progress | Never sent: tests check that every request goes to this site and that none is a POST. Undo, full delete and a shared-computer warning. Not encrypted, so anyone who can open this browser profile can read it |
| Tour seen or turned down | One mark, in `localStorage`, key `canspend-tour` | Says nothing about the person. "Delete everything" removes it (tested) |
| Colours and text size | Two words, in `localStorage`, key `canspend-display` | Says nothing about the person. "Delete everything" removes it (tested) |
| Site search | What is typed in the search box | Matched in the browser against a list in the page. Never sent, saved or put in the address |
| Short check on a program page | Answers about one program, some about health | Held in the open page only. Never saved or sent (tested) |
| Report a mistake, to GitHub | The program's name and id, and what the visitor then writes on github.com | Opens only when pressed. The link holds nothing about the visitor (tested), and the page warns that reports are public |
| Sample household to the tab's own storage | Made-up people, in `sessionStorage`, key `canspend-sample` | Gone when the tab closes. The visitor's own plan is neither read nor changed while a sample is open (tested) |
| Bank file to browser | Transactions | Read in the browser with a 10 MB limit. Nothing is saved until the user agrees |
| Backup file to and from browser | A full copy of the answers, unencrypted | Made only when the user asks. A restored file is parsed as data, its outer shape is checked, and a damaged one leads to a recovery page |
| Calendar file from browser | Program names and dates, no amounts | Made only when the user asks, with a note that people who see the calendar can read it |
| Site to browser (`/data/*.json`) | Public program and tax facts. The same files for everyone, so the request says nothing about the person | Built from validated records; drafts are left out |
| Browser to an official page | Only that a link was followed | New tab with `noopener noreferrer`; no answers in the address |
| Data files to website | Public facts | Schema validation, official-source allowlist, review before merge |
| Official pages to `watch/` (weekly) | Public page text | Official-site allowlist checked before and after redirects, size and time limits, scripts removed in memory and only text and link addresses saved (never the page itself), text compared but never run, new links listed for a person and never opened, never written to `data/`; the reading job has no write access or secrets |
| Developer to repo to host | Code | CI checks, secret scan, dependency scan, pinned actions |
| Repo to GitHub Pages | The built site: public pages and facts, no answers | The build job has no publishing rights; the publishing job runs no repository code. Pages are marked `noindex` |

## What must be protected later

Income, family, disability, Indigenous identity and immigration answers; budgets and imported transactions; sign-in credentials; and the correctness of published tax and program data.

## Threats and controls

| Threat | Control | Status |
|---|---|---|
| Wrong or tampered tax or program data | Schemas, official sources, independent verification, owner approval | Validation built; the rest is Phases 3 and 13 |
| Lookalike or unofficial links | Exact-domain allowlist, HTTPS only | Built and tested |
| Malicious dependency or CI action | Lockfile, exact versions, actions pinned to commits, audit, install scripts not approved by default | Built |
| Secret committed to the repo | `.gitignore`, gitleaks over full history, denied reads in Claude settings | Built |
| Script injection | React escaping and a content security policy. The policy still allows inline scripts, which Next.js static pages need | Answers now sit in the browser, so an injected script could read them. No page inserts raw HTML and no outside script loads. On the GitHub Pages build this is fixed: each page carries a policy that names its own inline scripts by hash, and nothing else may run (tested). **The server build must be tightened the same way before accounts exist** |
| Clickjacking, content sniffing, downgrade | `frame-ancestors 'none'`, `nosniff`, HSTS | Built and tested on the server build. **GitHub Pages cannot send these headers**, so another site could frame the preview. Accepted while there are no accounts and no action on the page sends anything |
| Another GitHub Pages site of the same account reads the answers | All sites at `<account>.github.io` share one browser storage. An outside review on 2026-12-31 found another project's key (`ow_round1_v1`) in the same storage, so this is happening, not a theory | The privacy page and the questions on the home page now say so in plain words ("A shared web address"). The site reads and deletes only its own keys (`canspend`, `canspend-tour`, `canspend-display`, `canspend-sample`). **The fix is the site's own domain or subdomain, which gives it its own storage: that costs money and is the owner's decision.** Until then, do not publish other projects that run scripts on the same account |
| One user reading another's data | Database row-level security, with tests | Phase 5 |
| Account takeover or enumeration | Passkeys, two-factor authentication, rate limits, uniform responses, safe recovery | Phase 5 |
| Database or backup exposure | Encryption at rest, plus application-level encryption for sensitive answers | Phase 5 |
| Personal data leaving Canada | Canadian region for functions, database and backups; no personal data in middleware, caches or logs | Function region set; provider confirmation pending |
| Personal data in logs, analytics or AI services | Never sent; tests check this | Built and tested |
| Partner or child data shared without consent | Minimum data, nicknames, consent confirmation | Built |
| Coercive partner with access to a shared household | Consider quick exit, neutral reminder text and session list | Phase 5 design question |
| Hostile bank import file | Parse in the browser with size limits; save only what the user keeps | Built and tested |
| Someone else uses the same browser | Warning on the privacy and household pages, one-step delete | Built; a quick-exit button is still to be decided |
| Browser storage is cleared or full | Warning when saving fails, and a downloadable copy | Built |
| Malicious text in a fetched government page | Isolated job with no user data, secrets or merge permission; changes are only drafts until the owner approves | Job built; approval console in Phase 13 |
| Owner console misuse | Two-factor authentication and no access to personal data | Phase 11 |

## Accepted for now

- Preview pages are public to anyone with the link, but marked `noindex` and hold no personal data on the server.
- The commit hook covers commits made through Claude Code. CI covers every pull request.
