---
name: next-phase
description: Plan, build, prove and record the next unfinished phase, jurisdiction or batch of the product spec.
disable-model-invocation: true
---

1. Read sections 1 to 6 of `docs/SPEC.md`, then `docs/PROGRESS.md`. Find the next unfinished phase (or jurisdiction in phases 3 and 12, or research batch) and read only that phase's section.
2. Present a short plan in plain language: what will be built, choices with one recommendation each, any cost, and what only the owner can do. Wait for approval.
3. Build only that unit of work. For research, follow the `program-research` skill. If only an owner task is missing, record it and continue locally.
4. Prove it. Run `npm run check` and, if the site changed, `npm run e2e`. Show the output or screenshots for every "Done when" item. Never weaken a test.
5. Have a separate subagent review the changes against the spec and report only gaps that affect accuracy, security or requirements. Fix them and rerun the checks.
6. Update `docs/PROGRESS.md` (status, decisions, open questions, owner tasks) and, if a data flow changed, `docs/threat-model.md`.
7. Commit. Do not push or deploy without the owner's approval.
8. If there is something to see, give the owner a preview with sample households and three things to try.
