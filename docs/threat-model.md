# Threat model

Target: OWASP ASVS Level 2 (current version). Last updated: 2026-12-30 (Phase 1). Update this file whenever a phase adds a data flow.

## What exists today

A static bilingual page, public tax and program data files, and build tooling. There are no accounts, forms, cookies, database or analytics, and the app does not collect personal data.

| Data flow | Contains | Protection |
|---|---|---|
| Visitor to website host | IP address and browser headers, as with any site | HTTPS, security headers, no third-party requests (tested) |
| Data files to website | Public facts | Schema validation, official-source allowlist, review before merge |
| Official pages to `watch/` (weekly) | Public page text | Official-site allowlist checked before and after redirects, size and time limits, text compared but never run, never written to `data/`; the reading job has no write access or secrets |
| Developer to repo to host | Code | CI checks, secret scan, dependency scan, pinned actions |

## What must be protected later

Income, family, disability, Indigenous identity and immigration answers; budgets and imported transactions; sign-in credentials; and the correctness of published tax and program data.

## Threats and controls

| Threat | Control | Status |
|---|---|---|
| Wrong or tampered tax or program data | Schemas, official sources, independent verification, owner approval | Validation built; the rest is Phases 3 and 13 |
| Lookalike or unofficial links | Exact-domain allowlist, HTTPS only | Built and tested |
| Malicious dependency or CI action | Lockfile, exact versions, actions pinned to commits, audit, install scripts not approved by default | Built |
| Secret committed to the repo | `.gitignore`, gitleaks over full history, denied reads in Claude settings | Built |
| Script injection | React escaping and a content security policy. The policy still allows inline scripts, which Next.js static pages need | **Must be tightened with nonces or hashes before accounts exist (Phase 5)** |
| Clickjacking, content sniffing, downgrade | `frame-ancestors 'none'`, `nosniff`, HSTS | Built and tested |
| One user reading another's data | Database row-level security, with tests | Phase 5 |
| Account takeover or enumeration | Passkeys, two-factor authentication, rate limits, uniform responses, safe recovery | Phase 5 |
| Database or backup exposure | Encryption at rest, plus application-level encryption for sensitive answers | Phase 5 |
| Personal data leaving Canada | Canadian region for functions, database and backups; no personal data in middleware, caches or logs | Function region set; provider confirmation pending |
| Personal data in logs, analytics or AI services | Never sent; tests check this | Phase 5 |
| Partner or child data shared without consent | Minimum data, nicknames, consent confirmation | Phase 5 |
| Coercive partner with access to a shared household | Consider quick exit, neutral reminder text and session list | Phase 5 design question |
| Hostile bank import file | Parse in the browser with size limits; save only what the user keeps | Phase 6 |
| Malicious text in a fetched government page | Isolated job with no user data, secrets or merge permission; changes are only drafts until the owner approves | Job built; approval console in Phase 13 |
| Owner console misuse | Two-factor authentication and no access to personal data | Phase 11 |

## Accepted for now

- Preview pages are public to anyone with the link, but marked `noindex` and contain no personal data.
- The commit hook covers commits made through Claude Code. CI covers every pull request.
