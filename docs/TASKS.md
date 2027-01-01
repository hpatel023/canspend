# Task register

Last updated 2026-12-31. Claude keeps this file current after every change.

This is the list of everything the owner has asked for, what state each thing is in, and where to find it. Technical detail is in `docs/PROGRESS.md`. The full plan is in `docs/SPEC.md`.

- Live site: https://hpatel023.github.io/canspend/en
- Code: https://github.com/hpatel023/canspend

**What the words mean**

- **Done**: built, tested and on the live site.
- **Partly done**: some of it is live, some is missing. The section says what.
- **In progress, not yet published**: built on the computer, not on the live site yet.
- **Not started**: nothing built.
- **Blocked**: cannot go on without something outside Claude's control.
- **Waiting on owner**: needs a decision or an action from the owner.

## Summary

| # | Task | Status |
|---|---|---|
| 1 | Build the whole product in the spec (14 phases) | Partly done, about 60% |
| 2 | Every number accurate, with an official source | Partly done |
| 3 | Federal benefits and credits | Partly done |
| 4 | Ontario benefits and credits | Partly done |
| 5 | Quebec benefits and tax | Blocked, waiting on owner |
| 6 | Income tax for every province and territory | Partly done |
| 7 | Benefits for the other provinces and territories | Started (British Columbia: 72 verified) |
| 8 | Always reading official pages and updating | Partly done |
| 9 | January 2027 rechecks | Not started (dates begin 2027-01-01) |
| 10 | "Not financial advice" notice | Done |
| 11 | Suggestions based on the person's own profile | Done |
| 12 | Sample account to try without typing | Done |
| 13 | Questions grouped in sections, better flow | Done |
| 14 | Tutorial on how to use the site | Done |
| 15 | Works from middle school to retirement | Partly done |
| 16 | Extra features thought up overnight | Done |
| 17 | Look: sleek, professional, in the CanWealth colours | Done to the brief; waiting for the owner's verdict |
| 17a | Day and night mode | Done |
| 17d | Printable one-page summary of the plan | Done |
| 18 | Graphs, pictures and visuals | Partly done |
| 19 | Clear structure and easy navigation | Done |
| 20 | Site works well and all checks pass | Partly done |
| 21 | On GitHub with a working link | Done |
| 22 | Remove unneeded files from GitHub | Done |
| 23 | Owner's name replaced with MapleWealth | Done |
| 24 | Keep the computer safe, no risky downloads | Done (standing rule) |
| 25 | Several agents, and a stored list of every task | Partly done |
| 26 | English and French | Partly done |
| 27 | Accounts, sign-in and paid hosting | Waiting on owner |
| 28 | Launch work (spec phases 12 to 14) | Not started |
| 29 | Open decisions for the owner | Waiting on owner |

Count: 11 done, 12 partly done, 3 not started, 1 blocked, 2 waiting on owner.

---

## 1. Build the whole product in the spec

**Asked:** 2026-12-30. Build the Canadian budgeting and benefits platform in the spec, first called CanSpend, renamed CANSave and then CanWealth by the owner on 2026-12-31.
**Status:** Partly done, about 60% of the whole spec.
**Where:** The live site. The plan pages are Overview, Pay, Budget, Bills, Plans, Benefits, Taxes, Papers and Settings. Public pages are Home, Programs, Money by age, Something happened, How it works, Glossary, Search and Privacy.
**Left:** Accounts (task 27), launch work (task 28), Quebec (task 5), other provinces' benefits (task 7), the owner's checks (task 29).

## 2. Every number accurate, with an official source

**Asked:** Many times ("make sure it's 100% accurate").
**Status:** Partly done. No one can honestly promise 100%.
**Where:** Every amount in `data/` has an official link and the date it was read. 342 of 344 program records passed a second, independent read. Tax results match the Canada Revenue Agency's payroll calculator for Ontario in 11 of 12 test paycheques to the cent; one is a cent off.
**Left:** A tax professional has not reviewed it. 2026 and 2027 tax figures are provisional until the official forms come out in early 2027. 38 federal pages did not open and need a person (`docs/manual-checks.md`). Two federal records are not verified.

## 3. Federal benefits and credits

**Asked:** 2026-12-30, in batches.
**Status:** Partly done.
**Where:** `data/programs/ca` (177 records, 175 verified). Shown on the Programs page and in each person's Benefits page.
**Left:** 38 programs whose official pages did not open. Two late records need a second read. 297 other items are listed with a reason for leaving them out (`data/excluded.json`).

## 4. Ontario benefits and credits

**Asked:** 2026-12-30.
**Status:** Partly done.
**Where:** `data/programs/on` (118 records, all verified).
**Left:** One of the three searches for programs was stopped after the antivirus alert and was not finished, so a few programs may be missing. 94 free public services are set aside for a later guide. Some Ontario sites refuse automated reading.

## 5. Quebec benefits and tax

**Asked:** 2026-12-30 ("then Quebec").
**Status:** Blocked, waiting on owner.
**Where:** `data/programs/qc` (49 records, all verified).
**Left:** Quebec income tax is not built. The solidarity credit, work premium, parental insurance, drug insurance and housing programs are missing. Revenu Québec and five other Quebec sites refuse automated reading, and the rule is not to work around that. The owner needs to download the documents listed in `docs/manual-checks.md`.

## 6. Income tax for every province and territory

**Asked:** 2026-12-31 ("building out all of the taxes, read all of Canadian tax law").
**Status:** Partly done.
**Where:**
- Federal tax and Ontario tax in full for 2025, 2026 and 2027 (`data/tax`, `packages/tax-engine`). Used on the home page calculator, Pay and Taxes.
- New on 2026-12-31: 2027 provincial tax for Alberta, British Columbia, New Brunswick, Newfoundland and Labrador, Nova Scotia, the Northwest Territories, Nunavut, Prince Edward Island, Saskatchewan and Yukon (`data/tax/2027`). Pay and Overview show it from January 1, 2027 with a note that it counts the rates, the basic personal amount and the CPP and EI credits only.

**Left, said plainly:**
- Manitoba is recorded but not shown. Two official pages give different thresholds, so it stays hidden until that is explained.
- Quebec provincial tax is blocked: Revenu Québec refuses automated reading (task 5).
- 2026 for the other provinces cannot be recorded: CRA has no readable 2026 payroll guide, and its page of 2026 rates has no basic amounts.
- Other provincial credits (age, spouse, low-income reductions) are in for Ontario, and for British Columbia from 2027. The other provinces and territories still have the basic amounts only.
- "All of Canadian tax law" is far larger than this. The engine covers a wage earner's and a retired person's usual return, not business, rental, capital gains detail or trusts.
- Owner check: compare one paycheque per province with CRA's payroll calculator.

## 7. Benefits for the other provinces and territories

**Asked:** Implied by "the best possible project for anything available in Canada".
**Status:** Started with British Columbia on 2026-12-31 (the owner said "keep going with British Columbia until it's done").
**Where:** All programs, filter "British Columbia"; and in a B.C. resident's own results. Batch 1 (19 records) is the family benefit, sales tax credit, renter's tax credit, home renovation credit and the credits on Form BC428. Batch 2 (16) is home owner grants, property tax deferment, home buyer exemptions and three smaller credits. Batch 3 (22) is income, hardship and disability assistance and their supplements.
**Left:** The rest of British Columbia (student aid, health and PharmaCare, housing, child care, work, energy), then nine more provinces and territories. This is the largest piece of missing content.

## 8. Always reading official pages and updating

**Asked:** 2026-12-30 and 31 ("always auto update", "updated every month").
**Status:** Partly done.
**Where:** `scripts/watch-sources.ts` and `.github/workflows/watch.yml`. Every Monday GitHub reads all the official pages behind the records (568 at the last count) and 12 official lists of programs. It reports what changed and drafts new amounts.
**Left:**
- It cannot open its change proposals until the owner turns on one GitHub setting (task 29).
- By design it never changes an amount on the live site by itself. A person checks first. A wrong amount is worse than a late one.
- Alerts and hiding out-of-date amounts need the owner console, which needs accounts (task 27).
- Pages that refuse automated reading are not watched.

## 9. January 2027 rechecks

**Asked:** 2026-12-30 ("keep going with the January updates").
**Status:** Not started. Most can only be done on or after 2027-01-01.
**Where:** The amounts already published for 2027 are in. The list of what to re-read is in `docs/PROGRESS.md`.
**Left:** Veterans rates, disability savings levels, the Canada Revenue Agency's 2027 filing dates, the family rule for disability savings plans, Quebec social assistance, Ontario's dividend credit rate, the disaster aid deadline of January 18, the 2026 tax forms when they come out, and seniors' tables on April 1.

## 10. "Not financial advice" notice

**Asked:** 2026-12-30.
**Status:** Done.
**Where:** The foot of every page: "General information and estimates only. This is not financial, tax or legal advice. Before you file or make a big decision, contact a tax professional or the Canada Revenue Agency." A test checks it is there.
**Left:** Nothing.

## 11. Suggestions based on the person's own profile

**Asked:** 2026-12-30.
**Status:** Done.
**Where:** Overview page, "Apply for these first": three programs picked from the person's own answers, plus next steps and advice for their age. Benefits page lists everything they are likely eligible for.
**Left:** Nothing. The rules are fixed rules, not a language model.

## 12. Sample account to try without typing

**Asked:** 2026-12-30 ("how you create a mock account").
**Status:** Done.
**Where:** Home page, "See a sample plan": three made-up households open a full plan.
**Left:** Nothing.

## 13. Questions grouped in sections, better flow

**Asked:** 2026-12-30.
**Status:** Done.
**Where:** Start page. One idea per screen, in four chapters: You, Family, Money, Your life. The first result comes after the money questions.
**Left:** Nothing known. The owner has not said whether the new flow feels right.

## 14. Tutorial on how to use the site

**Asked:** 2026-12-30.
**Status:** Done.
**Where:** A five-card tour offered once on the Overview, with a button to see it again. Also the "How it works" page.
**Left:** Nothing.

## 15. Works from middle school to retirement

**Asked:** 2026-12-30.
**Status:** Partly done.
**Where:** Money by age page (eight stages of life), the teen page (ages 11 to 18, forgets everything when closed), the School planner under Plans, and seniors' exact amounts.
**Left:** Student aid for provinces other than Ontario. Handing a plan to a child at 18 (needs accounts). A Quebec college sample family (needs Quebec).

## 16. Extra features thought up overnight

**Asked:** 2026-12-30 ("think about other features that would make this a 10000/10 website").
**Status:** Done.
**Where:** "Something happened?" pages for ten life events; one list of papers; search across the whole site; "Report a mistake"; light, dark and larger text; a short check on program pages that stores nothing; "What if?"; a monthly check-in; exact seniors' amounts.
**Left:** More ideas are welcome. None are waiting.

## 17. Look: sleek, professional, in the CanWealth colours

**Asked:** Seven times. The owner turned down green, plain navy, a serif look, a navy app with a side menu, a bright illustrated look ("looks too AI"), and a blue bank look ("i don't like it at all"). On 2026-12-31 they sent their logo and a bank's online banking screen and asked for "sleek and sophisticated", "less like AI slop", the name CANSave, and to "get rid of the test data".
**Status:** Done to the brief; waiting for the owner's verdict.
**Where:** Every page. White header with the CanWealth logo, red main buttons, near-black for everything else, white panels on light grey, square corners. The front page no longer shows a made-up household: it has the take-home calculator and panels of real figures (tax brackets, CPP and EI, coming payment dates, programs by type). Styles are in `apps/web/app/globals.css`; the logo is in `apps/web/public/brand`.
**Left:** The owner's opinion. The demo plans still exist (the owner asked for them earlier) but are named by situation, such as "Family of four".

## 17a. Day and night mode

**Asked:** 2026-12-31 ("make a day and night mode … like what websites have").
**Status:** Done.
**Where:** The sun or moon button at the top right of every page, and "Switch to night mode" in the phone menu. Text size and "same as device" are under Display at the foot of every page.
**Left:** Nothing.

## 17b. Remove the owner's test name from the greeting and let the next person start over

**Asked:** 2026-12-31 ("how do i reset it so that other people can use it", then asked twice to remove the test name shown in the greeting, on the front page and on the plan).
**Status:** Done.
**Where:** The name shown was one the owner typed into their own test plan; it is saved only in their browser and no other visitor sees it. "Not you? Start over" is beside the greeting on the front page and under the greeting on the plan's overview; it deletes everything saved in that browser after one confirmation (`apps/web/components/welcome.tsx`, `apps/web/components/overview.tsx`). The name is no longer written anywhere in the project's notes.
**Left:** The owner presses it once on their own computer. Nothing else.

## 17d. Printable one-page summary of the plan

**Asked:** 2026-12-31 ("keep going with British Columbia, then add the other features"; first of the features offered).
**Status:** Done.
**Where:** Benefits, "Print a summary of my plan"; or `/summary`. Income for the year, what to apply for, what to claim on the tax return with form numbers, what is already claimed, and the papers to gather, with a Print button.
**Left:** Nothing.

## 17c. Province picker on the front-page calculator

**Asked:** 2026-12-31 ("can you make the edits to make it good", after the list of suggested improvements).
**Status:** Done; it appears from January 1, 2027, when the 2027 tables come into use.
**Where:** Front page, take-home pay calculator, "Province or territory".
**Left:** Quebec and Manitoba (see 29). Figures for 2026 for the other provinces cannot be recorded from a readable official source.

## 18. Graphs, pictures and visuals

**Asked:** 2026-12-31 ("add visuals and graphs"), then the bank screen example the same day.
**Status:** Partly done.
**Where:** A graph of take-home pay as pay rises (home page and Pay), a graph of the path to the first goal (Overview), coloured bars showing where a year's pay and a month's money go (Overview, Pay, Budget). Each graph shows its figures when pointed at and has a table.
**Left:** The drawings and cartoon faces were removed because the owner said they looked AI-made. No photographs are used: pictures on the web belong to others, and saved web files set off the antivirus before. More graphs on Benefits and Taxes are an idea, not built.

## 19. Clear structure and easy navigation

**Asked:** 2026-12-30 and 31.
**Status:** Done.
**Where:** Three menu groups everywhere: Find money, Your plan, Learn. A side rail on a computer and a bottom bar on a phone inside the plan. A trail at the top of public pages. Search.
**Left:** Nothing known.

## 20. Site works well and all checks pass

**Asked:** Many times ("make sure the website works and works well", "everything is green").
**Status:** Partly done.
**Where:** The published version passed 1,464 checks, 5 hosted tests and 83 browser tests, and both GitHub runs were green.
**Left:** The changes now on the computer (tasks 6 and 17) pass the 1,507 quick checks but have not been through the browser tests yet. They will not be published until they pass.

## 21. On GitHub with a working link

**Asked:** 2026-12-30.
**Status:** Done.
**Where:** The two links at the top of this file. Any change Claude pushes to GitHub shows up on the site about two minutes later.
**Left:** The site is hidden from search engines on purpose until the owner's checks are finished.

## 22. Remove unneeded files from GitHub

**Asked:** 2026-12-30.
**Status:** Done.
**Where:** The raw search lists stay on the owner's computer and are not uploaded.
**Left:** The empty `Project-Charles` repository on GitHub can be deleted by the owner.

## 23. Owner's name replaced with MapleWealth

**Asked:** 2026-12-30.
**Status:** Done.
**Where:** Every commit is authored by MapleWealth. The owner's name and email are not in the code or the site.
**Left:** Nothing.

## 24. Keep the computer safe, no risky downloads

**Asked:** 2026-12-30, after the antivirus alert.
**Status:** Done. This is a standing rule.
**Where:** Only government sites are read. Only the text of a page is kept. No web page files, PDFs or programs are saved. The site that set off the alert is never visited. Secret scanning and vulnerability alerts are on in GitHub.
**Left:** The Mac's firewall is off (task 29).

## 25. Several agents, and a stored list of every task

**Asked:** 2026-12-30 (product, design, first-time visitor and accessibility roles) and 2026-12-31 ("create multiple agents to handle and store all the tasks").
**Status:** Partly done.
**Where:** This file is the stored list. The four-role review was done for the questions redesign on 2026-12-30.
**Left:** Agents for tax research and for reviewing the white design are being started on 2026-12-31. This file must be updated after each change.

## 26. English and French

**Asked:** In the spec.
**Status:** Partly done.
**Where:** Every page exists at `/en` and `/fr`. A missing translation stops the build.
**Left:** A French speaker has not reviewed the French (task 29).

## 27. Accounts, sign-in and paid hosting

**Asked:** In the spec (Phase 5).
**Status:** Waiting on owner.
**Where:** Not built. Today all answers stay in the visitor's own browser. Nothing is on a server.
**Left:** The owner must approve the cost first: about US$45 to $55 a month, prices read 2026-12-30. Until then there are no accounts, no reminders, no owner console, and no saving across devices.

## 28. Launch work (spec phases 12 to 14)

**Asked:** In the spec.
**Status:** Not started, except the weekly page reading.
**Where:** Nowhere yet.
**Left:** All of it. Most of it needs accounts.

## 29. Open decisions for the owner

**Status:** Waiting on owner. None of these stop today's work.

1. **GitHub setting.** Turn on "Allow GitHub Actions to create and approve pull requests" in the canspend repository, so the weekly reading can open its change proposals. Claude asked and has not had an answer.
2. **Other sites at the same address.** Four older sites on the same GitHub Pages address (one-wallet, firebase-project-website, Cryptocurrency-Final-Site, Year-9-hpatel-coding-project) could read what visitors save on CanSpend. Fixes: a custom domain, a separate GitHub account, or turning those sites off.
3. **Firewall.** The Mac's firewall is off.
4. **Contact address.** "Report a mistake" has no email address behind it.
5. **French review** by a French speaker.
6. **Tax professional sign-off** before the site is opened to search engines.
7. **Hosting and accounts.** Approve the monthly cost, or stay on the free preview.
8. **Revenu Québec documents.** Download the files listed in `docs/manual-checks.md`.
9. **Pages that did not open.** 38 federal pages and 13 Canada Revenue Agency files need a person to look at them (`docs/manual-checks.md`).
10. **The name.** "CanWealth" has not had a trademark or domain check. The site address and the GitHub repository still say "canspend".
11. **Screenshots.** Pictures of what the owner dislikes, or of sites they like, would speed up task 17.
