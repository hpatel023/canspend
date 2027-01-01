# Progress

## Status

| Phase | Status |
|---|---|
| 1. Foundation | Built locally; waiting on owner accounts for CI and the preview deployment |
| 2. Tax engine | Federal and Ontario built in full, and British Columbia in full for 2027. For 2027, nine more provinces and territories have provincial tax from the payroll guide's formulas (rates, basic amount, CPP and EI credits, and the BC reduction, Alberta supplemental credit and Yukon rules). Manitoba is recorded but held back. Quebec waiting on owner checks (`docs/manual-checks.md`) |
| 3. Benefits research | Federal: 177 programs recorded in eight batches, 173 verified. Nothing is published. 38 federal programs wait on pages that did not open. Ontario: 118 programs recorded in five batches, all verified |
| 4. Eligibility engine | Built for federal programs; spec review done and its bugs fixed |
| 5. Design and onboarding | Built in the browser. Accounts wait for the owner's hosting decision |
| 6 to 9, 11. Budget, bills, plans, tax time, results | First version built in the browser; spec review done, its bugs fixed and missing features built |
| 10. Kids and students | Teen page and School planner built. Awards and deadline tracker, tuition comparison and Ontario aid built; six sample families tested. Still to do: other provinces' aid, handover at 18 (needs accounts), CEGEP sample family (needs Quebec) |
| 12 to 14 | Not started, except the page watcher of Phase 13 |

## Decisions

On 2026-12-30 the owner asked the lead engineer to make all decisions. Spending, publishing and the sign-offs the spec reserves for the owner still need the owner.

| Decision | Choice | Reason |
|---|---|---|
| Product name | "CanWealth", chosen by the owner on 2026-12-31 with a new logo (red maple leaf with a piggy bank and a coin). It replaces "CANSave" from earlier the same day and the working name "CanSpend" | The logo picture spells the word "CanWeath", so the site uses only the leaf from the picture and sets the name as text. The name lives in `apps/web/lib/product.ts`. The address, the GitHub repository and the browser storage key still say "canspend": renaming the repository changes the link and needs the owner's word. |
| Monthly hosting budget | $0 until Phase 5, then about US$45 to $55 | Vercel Pro $20 and Supabase Pro $25, plus about $10 for a second database project. Prices read 2026-12-30. Needs owner approval before any purchase |
| Free or paid | Free through the beta; decide before launch | |
| Free forever if a paid plan is added | Tax results, benefit matching and all claim steps | These serve the product's main goal |
| Quick estimate without an account | Yes, in the browser only | Nothing is sent to the server |
| Preview hosting | GitHub Pages, as plain files (`npm run build:pages`) | The owner asked for GitHub on 2026-12-30. It is free, and answers stay in the browser, so no answers reach GitHub. It logs visitors' IP addresses. Its rules (docs.github.com, read 2026-12-30) do not allow a commercial online service, passwords or payments, and set a soft limit of 100 GB a month, so it suits the free preview only |
| Hosting once accounts exist | Vercel `yul1` and Supabase `ca-central-1`, provisional | Both list Canadian regions. Code stays portable (plain Postgres, no provider-only features) |
| Languages | `/en` and `/fr` pages with a typed text file, no library | A missing translation fails the typecheck |
| Where answers are kept | Only in the visitor's browser, until accounts exist | It works today at no cost, and there is nothing on a server to leak. The limits: one device, and clearing the browser deletes everything, so a copy can be downloaded |
| Which programs the preview shows | `verified` and `published` records | Before launch, change `shownPrograms` in `apps/web/lib/programs.ts` to `published` only |
| Look | A bank's site in the colours of the owner's logo: white header with the CanWealth logo and a thin red line above it, the plan's pages as a row of tabs with a red mark under the current one, white panels with a thin edge on a light grey page, square corners, Open Sans. The logo's red is used for the one main button on a screen and small brand marks; everything else that can be pressed is near-black. Other colour is kept for data and warnings. The front page shows no made-up household: its panels are the take-home calculator and real figures read from the data files (tax brackets, CPP and EI figures, coming payment dates, programs by type). The demo plans remain, named by situation and not by invented people. | The owner rejected six looks, then on 2026-12-31 sent a bank's online banking screen and their logo and asked for "sleek and sophisticated", less "AI slop", and to "get rid of the test data". Red is not used for links, progress or selected states so that it never reads as an error; the delete button is outlined instead of filled. |
| Day and night colours | A switch in the header (sun or moon) and in the phone menu changes between light and dark in one press. The fuller choice (same as device, light, dark, and text size) stays at the foot of every page; both show the same saved choice | The owner asked on 2026-12-31 for "a day and night mode like what websites have". Dark mode existed but only at the foot of the page |
| Daily rebuild | The "Publish the site" workflow also runs once a day (09:23 UTC) | The front page shows the tax year and figures as of the day it was built. Without this it would keep saying 2026 after January 1 until the next change was pushed |
| Starting over on a shared device | Beside "Welcome back, (name)" on the front page, and under "Good afternoon, (name)" on the plan's overview, there is "Not you? Start over". It asks once, then deletes every answer saved in that browser. The same thing is still under My plan, Household, Delete everything | The owner saw the name from their own test plan (2026-12-31) and asked how other people could use the site. Each visitor only ever sees what was typed in their own browser; this makes clearing it one press |
| Province on the front-page calculator | From the first tax year that has tables for other places (2027), the take-home calculator on the front page offers every province and territory the site can work out. Quebec and Manitoba are not offered. Outside Ontario the note says only the basic provincial credits are counted | The calculator read as Ontario-only although ten more tables were already recorded. The list comes from the data files, so a new table appears without a code change (`apps/web/lib/try-pay.ts`) |
| Menu | Three groups everywhere: Find money, Your plan, Learn. A menu for each on a computer, one sheet on a phone, and the same three columns in the footer. The list is in `apps/web/lib/nav.ts` | A flat row of links gave no sense of what the site holds. The menus work without scripts |
| Home page | The take-home calculator at the top, then panels of real figures read from the data files when the site is built: federal and Ontario brackets, CPP and EI, coming payment dates, programs by type, and the provinces table. No made-up household is shown (`apps/web/app/[locale]/page.tsx`) | Banks show the product, not a description of it. Nothing is typed in by hand, so the figures cannot drift from the rules. The owner asked on 2026-12-31 for a more informative, more financial front page |
| Personal plan | The overview greets the person, says which answers it uses, and lists next steps and advice for their age | The owner asked for something that feels individual. Fixed rules in `apps/web/lib/steps.ts` choose the steps |
| Teen page | Forgets everything when it closes | Safest choice for ages 11 to 18 |
| Teen page ages | 11 to 18; the spec says 13 to 17 | The owner asked for a site that works from middle school to retirement. The page collects nothing, so younger readers add no privacy risk |
| Money by age | A public guide for eight stages of life, from middle school to hard times | It gives each age a starting point. It lists only verified programs, and a test enforces that |
| Ontario credits that only reduce tax | Never shown as worth more than the Ontario tax left to reduce | Otherwise someone with low income would be promised money they cannot get |
| Finding new programs | The weekly reading compares 12 official lists (`data/discovery.json`) with the catalogue and exclusions | A person decides whether each new link is a program. Nothing is added by itself |
| Extra package | `packages/data-schema` | Scripts, engines and the site share one definition of the data |
| Runtime | Node 26 LTS, TypeScript 6 | typescript-eslint does not support TypeScript 7 yet |
| Tax years | 2025 (final forms, used to prove the annual calculation), 2026 and 2027 (provisional) | The 2026 forms are not out until early 2027 |
| Missing numbers | The engine leaves the item out and names it in `omissions` | A missing number is better than a wrong one |
| Take-home pay for Quebec work | Federal deductions only, no total | The provincial part needs Revenu Québec's guide |
| Tax in the other provinces and territories, 2027 | Shown for AB, NB, NL, NS, NT, NU, PE, SK and YT with the note that only the rates, the basic personal amount and the CPP and EI credits are counted | Source: CRA guide T4127, 124th edition, effective 2027-01-01, Table 8.1 and the basic amounts, read twice on 2026-12-31. Every constant in the table follows from its thresholds and rates. Other credits (age, spouse, low-income reductions other than BC's) are not in yet, so the result is labelled as a basic estimate |
| Manitoba tax, 2027 | Recorded in `data/tax/2027/mb.json` and tested, but not shown on the site (`HELD` in `apps/web/app/data/[file]/route.ts`) | T4127 for 2027 gives thresholds of $47,000 and $100,000. CRA's page of 2026 rates gives $47,564 and $101,200. Nothing official explains the difference, so Manitoba residents still see federal tax only |
| Ontario tax reduction per dependant, 2026 | $554 | The Ontario Fall Statement says $554. CRA guide T4032-ON for 2026 says $575 |
| OAS repayment threshold, 2025 | $93,454 | CRA's indexation page and the T1 agree. Line 16 of the Federal Worksheet's text version says $93,343 |

## Phase 2 evidence

- Ten Ontario paycheques (five each for 2026 and 2027) and two Quebec ones (federal part) were compared with CRA's Payroll Deductions Online Calculator. Eleven match to the cent. For 2026 weekly pay of $450, Ontario tax is one cent lower than the calculator. Not rounding the enhanced CPP deduction fixes that case but breaks the 2026 biweekly $1,400 one, so the engine keeps the guide's rounding.
- CRA's worked examples in guide T4032-ON match within one cent.
- Four 2025 returns match hand calculations on the official forms within two cents.
- About 3,000 random households across three years, using every input: swapping the partners or reordering the children never changed the household's refund, and no tax was negative.
- An independent review found no wrong numbers in the data files, but 13 gaps in the rules. All 13 were confirmed against the forms, fixed and given tests (`packages/tax-engine/test/dependants.test.ts`, `payroll.test.ts`). It also led to three smaller fixes: the Ontario caregiver amount no longer covers a spouse (TD1ON lists relatives only), earlier bonuses count when a new one is taxed, and situations the engine cannot handle are reported.

## Known limits of the tax engine

Reported in `omissions` when they apply:
- Outside Ontario and Quebec, 2027: provincial tax counts the rates, the basic personal amount and the CPP and EI credits only (`provincial-basic`). 2026 and earlier have no provincial tax for these places: CRA publishes no 2026 payroll guide in a readable page, and its page of 2026 brackets has no basic amounts.
- Ontario credit for other than eligible dividends in 2026 and 2027: rate not confirmed.
- 2027 EI repayment, LIFT credit, and Ontario medical and child disability amounts: not published yet.
- Ontario child care (CARE) credit, foreign tax credit, alternative minimum tax.
- Child care when someone studied or could not care for children and the weeks were not entered, or when both partners studied.
- A dependant with income above their basic amount: their other credits are not asked for, so a disability transfer may be shown too low.
- Tax withheld from pension income that is split, when the pension part was not entered. The household total is still right.
- EI repayment when the person has not said whether they had regular benefits in the previous 10 years. The repayment is shown.
- Separation or death during the year and medical costs of other dependants, when the household reports them (`situations`).

Not asked for yet, so not included: political contributions, other Ontario refundable credits, labour-sponsored funds, and tax on split income. In shared custody, the engine counts the child for the Ontario tax reduction in both homes; the form does not say whether that is allowed.

## Phase 3, federal: where to resume

- Discovery, first pass: three searches write to `docs/research/federal-by-person.json`, `federal-by-agency.json` and `federal-by-form.json`. All three searches are done (109, 287 and 256 entries, with many duplicates). Next: combine them, record `data/excluded.json`, and confirm the list for batch 5.
- Batch 1 drafts: child benefit, child disability benefit, groceries and essentials benefit, workers benefit, disability benefit, OAS pension, GIS, Allowance, Allowance for the Survivor, learning bond, education savings grant.
- Checked so far: the child benefit formula matches CRA's eight worked examples within one cent, and the groceries benefit formula matches all 27 rows of CRA's chart.
- Batches 1 and 2 were compared with blind checks on 2026-12-30: 25 of 28 records are verified. No recorded amount was wrong, but the checks led to fixes: exclusions for the groceries benefit, provincial income limits and maximums for the workers benefit, the income limit, late-start increase and recovery tax for OAS, residence in Canada for both Allowances, and the age 25 cut-off for the CPP children's benefit.
- Not verified yet: the education savings grant (no page says which income year it uses) and EI parental benefits (the 2027 extended maximum is calculated).
- Add to the Canada Disability Benefit later: a one-time automatic $150 payment from fall 2026 to people whose disability tax credit certificate opened the benefit.
- Before publishing batch 1: the five form pages on catalogue.servicecanada.gc.ca (CDB0004, ISP3008, ISP3025, ISP3026, ISP3550) must open. The site answers only some of the time. Do not publish these programs until then.
- The income thresholds of the Canada Disability Benefit for July 2026 to June 2027 are not on its amount page, so only the maximum is recorded.
- Batch 2 drafts (17): the seven CPP benefits, nine EI benefits and the disability tax credit. All 66 links opened on 2026-12-30 and 13 worked amounts match the official figures.
- Batch 2 decisions: amounts can now be weekly and can say how long payments last, because EI needs both. Self-employed people and fishers are routes into the EI special benefits, not separate programs.
- Batch 2 limits: the 2027 extended parental maximum ($449 a week) is worked out from the 2027 insurable earnings, not stated. The $25,921 family supplement and the reduction when CPP pensions are combined are not in the amounts. The disability tax credit shows a range; the tax engine gives the exact value.
- Dates to recheck: EI temporary measures end on 2027-06-12 (extra weeks) and 2027-10-09 (no waiting period). The fishing minimums and the $3,760 route were read on 2026 pages.
- Batch 3 drafts (17): Canada Student Loans, six student grants, both Repayment Assistance Plans, Severe Permanent Disability Benefit, loan forgiveness, RDSP with its grant and bond, dental care plan, apprentice loan, Wage Earner Protection Program. All 31 links opened and 12 worked amounts match on 2026-12-30. A blind check the same day matched every recorded amount and income limit, so all 17 are verified, and so is the workers benefit with its Quebec, Alberta and Nunavut rules. The check added missing conditions: residence and status for part-time student aid, schools that cannot receive federal aid, and the full rules of the apprentice loan.
- Batch 3 decisions: added the program type `loan`, so money that must be repaid is never shown as a benefit. Reservists and protected persons are routes into student aid, not separate programs.
- Batch 3 limits: student grants show a range, because the pages do not say how the grant shrinks between the two income limits. The savings bond is a range too: its formula is in the Canada Disability Savings Act, on the blocked Justice site.
- **Rule ending 2026-12-31:** until that day, a spouse, partner, parent or adult sibling can open an RDSP for an adult who may not be able to sign a contract. CRA states the end date; ESDC's page does not. Recheck in January 2027 whether it was extended, then update the RDSP record.
- Official pages that disagree: the RDSP pages of CRA and ESDC on the period after losing the disability tax credit, and the apprentice loan pages on when repayment starts (6 or 18 months). The records do not state either.
- `pca-cal.ca` was added to the official hosts: the Canada Apprentice Loan page on canada.ca links to it.
- Dates to recheck: student grant amounts are set only until 2027-07-31; dental renewals for 2027-2028 open in spring 2027.
- Batch 4 drafts (17): medical expenses and the refundable supplement, tuition, training credit, student loan interest, child care, moving, disability supports, caregiver, partner, eligible dependant, age, pension income, home buyers, home accessibility, multigenerational renovation, personal support workers. All 49 links opened and 24 of 24 calculations match on 2026-12-30. Two blind checks the same day matched every recorded amount and income limit, so all 17 are verified. They added finer conditions, such as residence in Canada for some dependants.
- Batch 4 decisions: amounts are for the 2026 tax year at the 14% credit rate, which a June 2026 Finance report states. A non-refundable credit is capped at the tax owed (`person.federalTaxBeforeThisCredit`), so it never promises money the person cannot get. Deductions show no dollar value, because it depends on the tax rate.
- Batch 4 limits: the income limits of the refundable medical supplement ($64,640) and the age amount ($107,819), and the caregiver limit ($29,374), are calculated from the 2026 indexed amounts. The same method gives exactly the limits CRA prints for 2025. Replace them when the 2026 forms are published.
- Batch 5 drafts (26): Veterans Affairs Canada benefits for members, Veterans, survivors, caregivers and former prisoners of war. On 2026-12-30 all 53 links opened, every dollar figure was found in its official source, and the monthly compensation formula matched all 24 rows of the 2026 rate table. Two blind checks the same day matched every amount, so all 26 are verified; they added finer conditions.
- Batch 5 limits: veterans rates change on 2027-01-01. Re-read the rates page and its PDF tables then, and update the records before publishing. The official pages give no amount for the detention benefit or the educational assistance for children. The pages for the death benefit, educational assistance and survivors’ income support link a form for another program, so the records tell people to call first.
- Batch 6 drafts (31): volunteer, employment, adoption, donation, political and educator credits; RRSP, FHSA, TFSA, Home Buyers’ Plan and Lifelong Learning Plan; new-home rebates; work, northern, support, union and pension-splitting deductions. On 2026-12-30 all 66 links opened and 20 of 20 calculations matched. Two blind checks the same day matched every amount and formula, so all 31 are verified.
- Batch 6 limits: amounts are for the 2026 tax year. CRA had not published a final act text for the gasoline tax pause (April 20 to September 7, 2026), so that record warns that this gasoline may not count.
- Batch 7 (17) and batch 8 (39), verified on 2026-12-30 by blind checks: CPP sharing and splitting, victims of crime, trades, electric vehicles, refugees, savings plans, business and capital losses, less common deductions, EI for special cases, language programs, athletes, pharmacare, settlements. The checks found errors, now fixed: two swapped phone numbers, and Métis survivors left out of the boarding homes settlement. They also added deadlines and conditions.
- Two late drafts need a blind check: Indigenous Skills and Employment Training, and the military Independent Legal Assistance Program.
- Coverage: `data/excluded.json` lists 297 programs and form lines that are not in the catalogue, each with a reason. The 38 programs whose pages did not open are listed in `docs/manual-checks.md`. Coverage is not complete until they are resolved.
- Batch 8 limits: the pharmacare law and Yukon's page were not readable. The electric vehicle record rests on the canada.ca summary, because Transport Canada's site refused access. The boarding homes and language program sites were added to the official hosts; canada.ca pages link to both.
- Dates to recheck: boarding homes claims close on 2027-02-22; Explore's draw deadline is 2027-02-02 and Destination Clic's is 2027-02-23; the Apprenticeship Training Grant opens in spring 2027.
- Six form pages on catalogue.servicecanada.gc.ca did not answer on the last try on 2026-12-30: EMP5632, EMP5633, EMP5635, ISP1002, ISP1640 and ISP1901. They must open before those programs are published.
- CRA’s page on the Canada employment amount says the person is “not self-employed”. The record does not exclude people who have both a job and a business, because the amount is based on employment income. Ask the tax reviewer.
- Savings plans are recorded without a dollar value, because they defer or shelter tax rather than pay money.
- CRA pages that are out of date: the home accessibility page still allows a double claim with medical expenses, which section 42 of Bill C-15 ended on 2026-01-01; the renovation credit page shows the 2025 rate (14.5%, $7,250), and 14% gives $7,000 for 2026. The records follow the law.
- `parl.ca` was added to the official hosts: Finance Canada's news release on Bill C-15 links to it.
- Pending law, not recorded: Bill C-43 would change the medical expense list for 2026 (in House committee on 2026-12-07). Budget 2026 proposes changes to caregiver, home accessibility and moving rules from 2027. Recheck both in Phase 13.
- Watching official pages (part of Phase 13, built early because rates change on January 1): `npm run watch` reads every source and application page, compares it with the last reviewed text in `watch/pages`, and writes `watch/report.md`. Where a recorded dollar amount changed in an otherwise identical line, it drafts the new record in `watch/drafts`. It never edits `data/`. After a recheck, `npm run watch -- --reviewed <url>` accepts the new text. `.github/workflows/watch.yml` runs it weekly and opens a pull request once the repository is on GitHub. Still to do in Phase 13: owner console approval, alerts, and hiding stale amounts on the site.
- The top-up tax credit for 2026 and 2027 uses the formula and the 7.14% rate in Bill C-15, section 125. That section depends on Bill C-4, which received royal assent on 2026-03-12.
- For the eligibility engine: in shared custody, each parent gets half of what full custody would pay on their own family income. The recorded child benefit formula is for full custody.

### Phase 3, Ontario: where to resume

- Batch 1 (18 verified): sales tax, energy and property tax, and Northern energy credits; child benefit; senior homeowners' grant; GAINS; four drug programs; Ontario Works; ODSP; two child benefits for families on assistance or with a child who has a severe disability; four Ontario tax credits. Records are in `data/programs/on/`. Tests compare the amounts with figures and examples that CRA and Ontario publish. All 39 links loaded on 2026-12-30.
- The blind check matched every amount. It corrected: GAINS stops at $4,416 and $8,832 of private income, not above them; people with a CPP disability benefit need not prove disability again for ODSP; the Transition Child Benefit has published maximums ($230 on Ontario Works, $207 on ODSP); time limits for appeals; line numbers.
- Batch 2 (35 verified): 14 credits on Form ON428, 4 refundable or donation credits, 8 home-buying and land transfer programs, 6 property tax programs, the family vehicle gift, and 2 First Nations tax programs. The blind check matched every amount. It led to fixes: a form line number with no source was removed, and bankruptcy limits, building dates, the four-year First Nations claim limit and transfers without payment were added.
- Batch 2 limits: the family farm land transfer conditions are on pages not read yet, so the record says to ask a lawyer. Ontario's first-time buyer rebate between $1 million and $1.5 million rests on "mirrors the federal rebate". The partial amounts between $1.5 million and $1.85 million have no published formula.
- Batch 3 (29 verified): children's and seniors' dental care, assistive devices, northern travel, long-term care fees, disability and autism services, help for youth leaving care, Soldiers' Aid, OSAP, Learn and Stay, Better Jobs, apprentice money, child care subsidy, housing help, emergency assistance, energy bill help and court fee waivers. The blind check matched every amount. It corrected appeal steps, two waiting-list claims that no page supports, the high-school rule for the completion bonus, and more ways to get a court fee waiver.
- Batch 3 limits: income limits for the electricity and energy programs are on sites not read yet, so the records say where to find them.
- Batch 4 (29 verified): adoption, kinship and temporary care money; fertility, cleft, jaw implant and metabolic programs; emergency care abroad; long hospital stays; parking permits; application fees for youth in care; bursaries and graduate scholarships; student loan relief; Starter Company Plus and Summer Company; job partnerships; athletes; disaster aid; uninsured accidents; land title losses; marriage licence and name change fees. The blind check matched every amount and added missing limits.
- Batch 4 limits: two ontario.ca pages disagree on when aftercare benefits end for adopted youth (24 or 25); the record uses the youth page. The 2027 Summer Company date is not posted yet. Nurse and personal support worker incentives wait until ontariohealth.ca can be read. The disaster aid areas and the January 18, 2027 deadline need a new check after that date.
- 128 Ontario entries were added to `data/excluded.json` with reasons. 94 of them are free public services, kept for a later guide. The catalogue itself covers money, credits, discounts and paid-for care.
- Sources disagree or are silent on: the yearly amount below which the Trillium Benefit is paid at once (CRA's guide says $360, its program pages say $500; the record uses $500); whether income exactly at the Seniors Co-Payment limit qualifies, and for which year; Trillium drug income (the page says "after tax" but points to line 23600, which is before tax).
- Discovery: `docs/research/ontario-by-form.json` and `ontario-by-agency.json` (292 leads, 21 blocked sites) are done. The search by person was stopped on 2026-12-30 after an antivirus alert and is not finished. New downloads wait for the owner's virus scan.
- Security: on 2026-12-30 Avast quarantined a page that the search by person downloaded from ecegrants.on.ca (`HTML:Script-inf [Susp]`, a suspicious script in the page). The page was saved by curl, never opened in a browser, and is not used in this project. Do not visit, link to or record ecegrants.on.ca unless the owner clears it. All downloads and that search were stopped. From now on: read only government sites, keep only the text of a page, and never save its scripts to disk.
- Every Ontario record has the rule "lives in Ontario", and a test proves that nobody in another province sees one.
- Site rules: ontario.ca asks for one second between requests, and canada.ca closes CRA's form files to automated readers. `npm run watch` now obeys each site's `robots.txt`. Earlier work had read some of those CRA files; `docs/manual-checks.md` lists them for the owner to confirm.
- Known limits: GAINS shows its rule and $92 maximum, not a personal amount. Ontario Works and ODSP show the single-person maximum; family amounts are in policy directives 6.1 to 6.4.
- Dates to recheck: the credits change each July; the Seniors Co-Payment limits change each August 1; new-home HST rebates change after 2027-03-31.

### Phase 4: eligibility engine (built 2026-12-30, federal programs)

- `packages/eligibility` answers likely, needs information or not eligible, with reasons, amounts, the questions that would settle it, and changes over the next 12 months. Tests cover every condition of all 119 federal programs, plus 48 sample households whose expected results were written before the code ran.
- The first run corrected the sample data, not the rules: seven households had unanswered questions, one had an arithmetic slip, and one expected a partner credit that is worth nothing to someone who owes no tax.
- The question texts are in `packages/eligibility/src/questions.ts`, beside the rules, so a test can prove that no program needs an answer the site never asks for. All other text stays in `apps/web/lib/i18n.ts`.
- Found and fixed: the workers benefit had no upper income limit, so high earners looked eligible. The limits now come from the 2025 Schedule 6 forms; the 2026 forms will replace them. Outside Alberta, Quebec and Nunavut the tax engine gives the exact amount.
- The disability benefit's income limit for July 2026 to June 2027 is not published. Below the 2025-2026 limit the result is "likely"; above it the site says the limit is unknown.
- Shared custody: half of the child benefit when every child is shared. With both kinds of custody, a range.
- If last year's net income was not entered, this year's estimate is used, the result says so and confidence drops.

### Deadlines and payment dates (2026-12-30)

- `data/dates.json` holds them. All ten 2027 payment calendars on canada.ca were read in English and compared by script with the French page: every date matches. `npm run watch` now reads these pages too.
- CRA has not posted the 2027 filing, self-employed and instalment dates. The site shows the usual days, says they are not confirmed, and a test checks that none falls on a weekend. Recheck in January 2027, then set `confirmed`.

### Spec review of phases 4 to 9 and 11 (2026-12-30)

A separate review found 23 bugs and two groups of missing features. Each bug fix has a test, in `packages/eligibility/test/review.test.ts`, `packages/budget/test`, `apps/web/test/results.test.ts` or the browser tests. What changed for a visitor:

- The suggested budget counted refunds and pension savings as income. It now lists take-home pay, other income, and tax to set aside.
- A pension or EI payment entered as income is no longer added again as a benefit, in the budget or in "What if?".
- A figure from a notice of assessment needs that year's work income and Old Age Security for OAS benefits. Two new questions ask for them.
- Retirement, loss and children topics open again when age, widowhood or a child makes them matter.
- Tracking a claim and "Your answer" now agree. Claims already sent have their own list and leave the "may be missing" total. Single payments are shown apart from yearly ones.
- Rent or buy uses each year's real mortgage payments. Forecasts stop paying into a goal once it is reached, and use the next payday when it is known.
- Two bills from one company are told apart, and "still charging" needs a charge after the cancel date.
- Choosing "single" no longer deletes the partner. Consent is asked each time a partner is added.

Also added: "What if?", a monthly check-in, official searches for money already owed, and nine checked cancellation pages (`data/merchants.json`).

**Missing features from the review, now built:** inputs and steps behind each calculated benefit amount; a reminder date for a submitted claim; one-adult view and hidden sections on the overview; date of a status change, older unfiled years and benefits already received at the start; separate agreement for questions on health, disability, immigration and prison; why each question is asked; "Not sure" for yes/no answers; bill owner and split; savings sent to a goal; hiding and reordering goals, debts and assets; net worth history; rental property; saved contribution room; return lines beside each tax claim. The site can also be installed on a phone.

Choices made: the reminder date is picked by the user, because official processing times are text and vary by case. Sensitive topics that nobody agreed to answer stay "need more information", never "not eligible".

Not built yet: a contact address for "Report a mistake" (owner), and claims for past years.

Browser tests need spare CPU. On a busy computer use `npx playwright test --workers=3` in `apps/web`; with a load average of 75, five tests timed out and then passed unchanged.

### School planner (Phase 10, 2026-12-30)

Under Plans, School: savings for each child with a range, a warning before the age-15 grant rule closes (rule read on canada.ca), comparison of school choices, weekly money until the end of the school year, and official aid and repayment links. Monthly repayment leaves out interest until the lender's rates are recorded. The awards tracker holds awards, school applications, aid forms and housing dates. It sorts by date, warns 14 days before, warns about fees to apply, counts only awards that were won, and adds coming dates to the overview and calendar file. It stays in the browser like the rest. The tuition comparison uses the tax engine and the official $5,000 limit; a test checks it against a full return for a couple. It does not say whether fees kept for later can still be transferred: that rule is not confirmed yet, so it links to the sources.

The program list searches names, agencies and amounts, and filters by government and by what applies to the visitor.

**Order of work.** The product (phases 5 to 11) is built next on the verified federal data. The rest of Phase 3 (remaining federal programs, Ontario, Quebec) follows.

**Links, 2026-12-30.** `npm run watch` read all 568 official pages behind the records. None is gone and none changed. 17 could not be read: 13 because the site asks automated readers not to open them, 3 because Veterans Affairs' rules could not be read, and 1 Ontario law page that came back empty. These need a person. The first reading of the 11 lists was reviewed by hand. It led to batch 5.

**Ontario batch 5 (7 verified).** Five WSIB benefits for work injuries, Peak Perks and Home Renovation Savings. The free energy upgrades record now shows its income limits. The blind check matched every value and added appeal limits, the rule for people hurt at 63 or older, and card expiry. Ontario.ca still says Home Renovation Savings pays "up to $200"; the program's own page lists rebates up to $12,000, so the record uses that page. `wsib.ca` and `saveonenergy.ca` were added to the official hosts because ontario.ca pages name them. Shared-equity homes are in `data/excluded.json`. WSIB's yearly maximum and current base amounts are in its policies, not read yet.

**Faster results.** Checking a household against every program reuses the answers that programs share, so it takes about a quarter of the time. All 36,740 results for the sample families on two dates, and 12 year-ahead lists, were identical before and after.

**January 2027 updates, 2026-12-30.** The amounts already published for 2027 were already in: CPP, EI, OAS and the Guaranteed Income Supplement (January to March), the wage earner program and the TFSA. The 2027 RRSP limit, tool threshold, work travel limit and basic personal amount were added, each read again on CRA's pages. Not published yet: veterans rates (the page still shows 2026), disability savings grant and bond income levels, and CRA's 2027 filing dates. The family member rule for RDSPs still ends on 2026-12-31.

- Each record that is reset on a schedule now has `amountsUntil`, the last day its amounts are known to apply. The program page shows it. After that day a result says the amount has ended and its confidence is low. For a tax credit it names the last tax year covered. The weekly reading lists the records that end within 45 days.
- Found and fixed: 94 records had a note about the amount, such as "Up to 26 weeks" or "This is a loan that you pay back", that the site never showed. Program pages and results now show it.
- Tax credit records keep their 2026 amounts, because the return people file in early 2027 is for 2026.

**Quebec batch 1 (18 records).** Family Allowance and its three supplements, seven Québec Pension Plan benefits, Social Assistance, Social Solidarity and Basic Income, and four student aid programs. The catalogue now handles three governments: the filter, home page, results note and tests cover Quebec, and the site will not build if a government's records are published without a name for it.

- Sources are Retraite Québec and Québec.ca. Revenu Québec, RAMQ, CNESST, RQAP, Habitation and Justice refuse automated access; see `docs/manual-checks.md`.
- Social Assistance and Social Solidarity amounts have no `amountsUntil`: the page does not say which year they cover. Recheck after January 1.
- Quebec retirement pension: the amount is text only, because the most anyone can get would distort the yearly total.
- Québec Perspective Scholarship is closed to new students, so it is only offered to students who already received it.
- The blind check matched every amount. It added the 60-day appeal to the Tribunal administratif, scholarship deadlines and the under-66 rule for the disability pension.

**Quebec batch 2 (23 records).** Six home energy and flood grants, discounted flights, $9.95 child care, two student disability allowances, four social programs, seven programs for devices and supplies, medical travel and ambulance bills.

- On Québec.ca the French page is often newer than the English one. The flight program's end on March 31, 2027 and the 2027 child care rate were found on the French pages. Read both languages.
- The blind check matched every amount and date. It added missing conditions: the Duplessis program excludes people it paid between 2001 and 2003, the Rénoclimat battery grant, bicycles are on loan, and a doctor must confirm a child's disability.
- The child care page gives no age limit for the reduced rate, so the record has none.
- Some amounts are on old pages: ambulance (August 2024), and pregnant minors and assistance dogs (2023). The first two records say so.
- Aim for Employment shows no basic amount, because its amounts page still has older figures than the Social Assistance page.
- Recheck by March 31, 2027: Regional Air Access ends, the old Rénoclimat rules end, and Éconologis sign-up is closed for the season.

**Quebec batch 3 (8 records).** Rebates for new and used electric vehicles, two charging station grants, help for crime victims (IVAC), free French courses with an allowance, Ma place au soleil and Youth in Movement Towards Employment. Quebec now has 49 records, and eight programs are listed in `data/excluded.json` with the reason.

- The blind check matched every amount and date. It added the $25 weekly travel aid for French students and the warning about charger promotions. The pages on free courses and the travel aid were read again by the lead, because the checker was given the wrong page for the first.
- Electric vehicle amounts are set by registration date: the used vehicle rebate ends after December 31, 2028.
- Ma place au soleil rests on a page last updated in February 2024.
- Still missing for Quebec: everything on the refused sites, including the solidarity credit, work premium, parental insurance, prescription drug insurance and housing programs, and the Quebec income tax engine. Quebec is not complete until the owner's downloads are read.

**British Columbia batch 1 (19 records), 2026-12-31.** The B.C. family benefit, sales tax credit, renter's tax credit, home renovation credit for seniors and persons with disabilities, the tax reduction credit and 14 non-refundable credits on Form BC428. The catalogue now names a fourth government; the status line, FAQ, filter and results note say what is and is not included for B.C.

- Method: three searches (by person, by ministry, by tax form) with a new text-only reader (`gettxt.py` in the session's scratch folder) that accepts official hosts only, obeys each site's robots file and never saves web pages or PDFs. The form search is in `docs/research/bc-by-form.json`.
- Sources are the Province's pages on gov.bc.ca and CRA's 2025 guide for B.C. The 2026 amounts come from the Province; CRA has not published its 2026 forms, so line numbers are those of the 2025 forms.
- The blind check matched every amount, threshold and line. The family benefit, sales tax, renter's, renovation and political contribution formulas were tested against worked examples.

**British Columbia batch 2 (16 records), 2026-12-31.** Home owner grants (regular, seniors, people with disabilities, surviving spouses of veterans, three low income and veterans supplements), property tax deferment, the first time home buyers' program, the newly built home exemption, three property transfer tax exemptions for family transfers (home, cottage, farm), the fuel tax refund for persons with disabilities, the training tax credit for apprentices and the farmers' food donation credit.

- Home owner grant amounts are those in force from January 1, 2027 ($570 regular, $845 additional, no northern and rural extra). The 2027 grant threshold is not published; the records give the 2026 figure ($2,075,000) and say so. Listed for the January recheck.
- The pages for the disability and veterans supplements have not been updated and still show $1,045 for northern and rural areas; the records give $845, as the seniors pages say the $200 extra has ended.
- The Province's own applications for the home owner grant, deferment and the newly built home exemption ask for a social insurance number. The records say so in plain words; this site never asks for it.
- Three leads are in `data/excluded.json` with reasons: property transfer tax exemptions for First Nations (applied by the lawyer at registration, mostly for governments), the speculation and vacancy tax credit (automatic on the notice) and provincial sales tax exemptions (applied at the till).
- New questions: SkilledTradesBC apprentice, B.C. disability assistance, and a home or cottage passing from a close relative (the "buying a home" topic now also says "or getting one from family").
- The blind check read 41 saved pages and 7 more, was refused none, and matched every amount, limit, form number and deadline. Changes made after it: the deferment record accepts the disability route with a doctor's certificate (form FIN 58) as the documents page does; the home buyers' record says larger lots get part of the exemption; the fuel refund record says an appeal must arrive within 90 days. All 117 links on the B.C. records load.
- The checker found slips on the Province's own pages (two wrong cells in the newly built home table, an example that gives two different amounts on the family home page, "simple interest" still on one deferment page). The records do not repeat them.

**British Columbia batch 3 (22 records), 2026-12-31.** Income assistance, hardship assistance, disability assistance, the Persistent Multiple Barriers category, the Senior's Supplement, the seniors' bus pass, the transportation supplement, dental and optical supplements, Healthy Kids, Transitional Health Services, Medical Services Only, and the crisis, winter, school start-up, burial, diet, natal, nutritional, monthly nutritional, medical equipment and medical transportation supplements.

- The blind check read 59 saved pages, made no web requests and matched every amount in the records.
- The ministry's pages give two time limits for an appeal to the tribunal: 7 business days on the public page (2023) and 20 business days in the policy manual (2024). Every record says both and tells the reader to act within 7.
- Where the public page and the policy manual differ in wording, the record follows the manual: disability lasting "at least two years", seniors' bus pass on income assistance at "60 or older". The bus pass record gives both processing times (15 business days and four to six weeks).
- Income assistance rates are dated August 1, 2023 and disability rates December 1, 2025; the records say so. The dental and optical fee schedules and the Senior's Supplement income table are PDF files and were not opened, so those records give no dollar limit for glasses or emergency dental care.
- New questions: on B.C. income assistance, on B.C. disability assistance, and left B.C. assistance because income rose.
**British Columbia batch 4 (15 records), 2026-12-31.** StudentAid BC: the integrated student loan, part-time aid, both B.C. Access Grants, four programs for students with disabilities and the learning disability bursary, the Adult Upgrading Grant, the tuition waiver and two grants for former youth in care, the nurses' bursary and loan forgiveness. Read independently from 41 saved pages. Every figure matched. The check added the newcomer exception to the residency rule, two jobs and the full-time study rule in loan forgiveness. Left out with reasons (`data/excluded.json`): the B.C. Scholarship Society programs (the society's site is not on the official list), three repayment programs already covered by federal records, tuition-free upgrading (a fee rule), and Pacific Leaders loan forgiveness (closed to new applications on 2027-01-01).

- `studentaidbc.ca` was added to the official list; the B.C. government's "Pay for school" page names it.
- StudentAid BC's home page says new applications from students at private schools are on hold. The banner has no date. The loan record says so; recheck in January.
- British Columbia now has 72 verified records. Next: child care and family, health and PharmaCare, work, housing and energy, transport and legal help.

**Printable summary (2026-12-31).** `/summary` puts the year's income, the programs to apply for, the credits to claim on the return (with form numbers), what is already claimed, and the papers to gather on one page with a Print button. It is linked from the claim plan in every view. It holds nothing that is not already on the other pages, and it is built in the browser like the rest of the plan. Basic credits that every return gets are left out, so a plan with only the first answers shows none yet.
- Non-refundable credits show "up to" amounts or a rate in words, not a figure for the person: the tax estimate for B.C. counts only the basic amounts, so the site cannot yet cap a credit at the B.C. tax owed.
- The age amount's reduction rate is not on any page that could be read (it is on the PDF worksheet), so the record gives only the income where it starts to fall.
- Not confirmed: royal assent of Bill 2 (Budget Measures Implementation Act, 2026), which sets the 5.60% rate and the $690 tax reduction for 2026. The Province's rate and credit pages state them as the 2026 figures, and CRA's 2027 payroll guide uses them, but the B.C. laws site refuses automated reading. Listed in `docs/manual-checks.md`.
- Held back: the B.C. children and youth disability supplement (July 2027), which the Province still calls proposed.
- Still to record for B.C.: everything from the searches by person and by ministry (income and disability assistance, health, housing, child care, student aid, energy), and the remaining lines of the tax forms.

**Online, 2026-12-30.** The owner created https://github.com/hpatel023/canspend and approved publishing. The site is at https://hpatel023.github.io/canspend/. Uploads use GitHub's official command line tool in `~/.local/gh`, signed in by the owner. The raw search lists in `docs/research/` stay on the owner's computer and are no longer uploaded. Secret scanning, push protection and vulnerability alerts are on.

**New look, 2026-12-30.** At the owner's request the green design was replaced with navy and royal blue; gold marks money to claim. Decisions:

- Three sample households open a full plan without typing anything. They are kept apart from the visitor's own plan and are checked by the same rules.
- The overview starts with "Apply for these first": three different programs from the person's own answers. Credits that come with nearly every return are left out, and loans come after money that is not paid back.
- The budget shows the five biggest costs, and the overview shows progress on the first goal.
- The home page explains how it works and answers common questions. Phones have a menu.

## Overnight plan

Asked for by the owner on 2026-12-30: think of what else would make the site excellent, and build it. Each item is tested, committed and put online before the next.

Redesign, asked for by the owner the same night (easier questions, sections, a tutorial, clearer pages). Reviewed from four points of view: product, design, a first-time visitor, and accessibility.

- Questions: one idea on each screen, in four chapters (You, Family, Money, Your life). The first result comes after the money questions; everything later is optional. The province is no longer filled in for the visitor.
- A topic counts as "does not apply" only if the person saw it and left it empty. Private topics that were not opened stay unanswered.
- "Yes", "No" and "Not sure" save by button, because arrow keys on radio buttons saved answers by accident. An empty amount is no longer saved as zero.
- A tour of five cards, offered once, with a button to see it again.
- Benefits: one row for each program, in six parts. Well-known programs come first under "To check". That list only sets the order; the rules still decide.
- Phone: a bar at the bottom with four pages and "More".

1. [x] New look, samples and suggestions: put online.
2. [x] Exact amounts for seniors. The Guaranteed Income Supplement and both Allowances now follow the official tables on open.canada.ca. A test compares every one of the 5,151 income bands. The tables change every quarter: next on April 1, 2027. They assume a full Old Age Security pension; someone with fewer than 40 years in Canada may get a different amount.
3. [x] "Something happened?" (`/events`): a page for each life event (a baby, a lost job, a separation, a death, a move, a first home, illness, caring for someone, arriving in Canada, retiring), each with what to do first and the checked programs.
4. [x] One list of papers (`/papers`): every document needed for the household's likely claims, each listed once, to tick off and print.
5. [x] Search the whole site (`/search`): life events, programs, words and pages in one box. It knows short names such as CCB and everyday words such as "dentist".
6. [x] "Report a mistake" on every program page: opens a public GitHub issue, with a warning first.
7. [x] Display settings at the foot of every page: light, dark or automatic, and larger text.
8. [x] A short check on public program pages that stores nothing (spec, Phase 11). It is offered where up to nine plain questions settle the rules. Programs that depend on the whole household, such as the Canada Child Benefit, link to the full questions instead.
9. [x] Third design, asked for by the owner at 00:35 on 2026-12-31 ("very visually strong", "a lot more of a comprehensive structure", "easy to navigate", like a bank's site). In three stages, each tested and put online:
   - [x] Stage 1: typeface and colours, grouped menus, column footer, and a home page with pictures of a real sample plan. Put online 2026-12-31.
   - [x] Stage 2: one template for the public pages (a trail, a page band, clearer program pages). Put online 2026-12-31.
   - [x] Stage 3: the plan pages (headline amounts in the display typeface, a stronger greeting, a titled side menu). Put online 2026-12-31. More charts on the overview are still an idea, not done.
   - [x] Stage 4, after the owner rejected the serif look at about 00:40 on 2026-12-31 and asked for a bank's app: sans typeface and brighter palette everywhere, the plan as an app with a side rail, and a rebuilt dashboard.
   - [x] Stage 5: the same patterns on the other plan pages. The dashboard opens with one full-width card (the yearly amount and how many programs sit behind it), then three even cards. Pay shows the year beside the monthly amount, with pay slips and refunds side by side. Each bill is one compact row. Short forms sit on one line on a computer. The side rail ends with a privacy note.
10. [x] The finished site read against Phase 11 of the spec on 2026-12-31. This was done by the same engineer, not a separate reviewer; a second reader is still worth having. Found in place: the four questions each with a next action, the switch between adults and the household, the claim plan with its record and tick list, marking a program as claimed or received, the total received, public program pages in both languages with the short check, the glossary with the notice of assessment guide, "Report a mistake", the scam reminder, and the installable app. Still missing, each for a recorded reason: the owner console and reminders (both need accounts, Phase 5), a contact address (owner), and search engines (the site stays hidden from them until the owner checks are finished).

## Fix list of 2026-12-31

The owner sent an audit of the live site with 23 fixes and asked for all of them, with a new name (CanWealth) and a less machine-made look. Decisions taken while doing it:

- **Name.** The site is CanWealth. The owner's picture spells the word "CanWeath", so only the leaf is used as a picture and the name is set as text. The address, the repository and the keys in the browser's storage still say "canspend": renaming the repository changes the link and needs the owner's approval, and renaming the keys would lose saved answers.
- **Year.** The home page figures and the calculator open on the current year and offer the next one. The browser picks the year from today's date, so January 1 needs no rebuild. The footnotes name the year they belong to.
- **Ontario LIFT credit for 2027.** Ontario has not published it. The 2027 table leaves it out and the calculator says so. Nothing was guessed.
- **Calculator.** One maximum ($250,000) for the box, the slider and the chart. The amount is rounded to whole dollars first. Empty shows a prompt; zero shows four lines of $0.
- **Savings.** FHSA deductions are capped at the year's limit plus what the person says they carried forward (figures in `data/tax/<year>/ca.json`, from canada.ca). The questionnaire warns about an RRSP above 18% of pay or the year's dollar limit, and about deductions above income. It warns and does not block, because only the notice of assessment shows a person's real room.
- **Unlikely pay.** Above $500,000 a year for one job the questionnaire shows the yearly figure and asks the person to confirm.
- **One pay figure.** The headline is the yearly amount kept. The monthly average and what paycheques bring are shown under it, each named.
- **Program counts.** A program is counted once, under the tab where it is shown first.
- **Tax-time list.** Ontario's child care credit is listed under the partner who claims child care, with Schedule ON479-A and no federal line. A credit that only lowers tax is left out for a person with no tax to lower, and the page says so.
- **Amounts.** Where a program's checked formula has a limit, the page shows "Up to" that limit (`ceiling` in `packages/eligibility/src/rules.ts`), so the figure moves when the formula is updated. Twenty-four programs with no single limit now say in words what the amount depends on. The optional field `each` holds "for each child under 6" and the like.
- **Eligibility.** A short list in plain words comes first; the full rules are in a closed section.
- **Old years (fix 23).** The seven pages were read. Each old year is a real rule date (for example costs since April 1, 2019) or a note that the government page itself is dated. Nothing changed.
- **Shared address.** Other sites published under the same github.io account could read this site's saved answers. The privacy page says so. The cure is the site's own domain, which costs money: owner's decision.
- **Fifth design.** The owner said the site still looked machine-made and asked me to look at sites people made. Read for structure only: canada.ca Benefits, GOV.UK Benefits, a large bank's personal banking page and an investment firm's home page (two more refused automated access). None used numbered step cards, statistic tiles, icon grids or a closing call-to-action band; they use short headings and plain lists of links with one line each. The home page was rebuilt that way: no label above the headline, one headline colour, "What you can do here" as a ruled list beside the calculator, and the rest as two columns of ruled lists. The initials discs and the red numerals are gone.

**British Columbia's tax in full for 2027, 2026-12-31.** The calculator now fills in Form BC428: age, spouse, eligible dependant, caregiver, pension, disability, tuition, medical and donation amounts, transfers from a partner, the dividend credit and the tax reduction.

- Source: the province's own page of basic credits (2026 amounts, frozen for 2027 to 2030) and CRA's line-by-line guide. The guide's 2025 income limits ($12,181 and $24,810) equal what the same arithmetic gives for 2025.
- The rate at which the age amount falls is only in a PDF worksheet and in the Act, and both sites close those pages to automated reading. For a senior with net income above $44,119 the age amount is left out and the page says so. It is worth at most $332.
- Left out: provincial tuition carried from earlier years (only the federal figure is asked), volunteer and adoption amounts, minimum tax and the foreign tax credit.
- Tests are worked by hand from the two sources, and a worker with no other credits is compared with the payroll formula at 41 levels of pay.

**Three planning calculators, 2026-12-31.** On the Plans page: how much home a household can afford, when to start CPP and OAS, and RRSP or TFSA. Nothing typed in them is saved.

- The lending and pension rules are in `data/planning.json`, each with its official page in both languages. The monthly reading watches those pages.
- The tests use official worked examples: the down payment and insurance examples of the Financial Consumer Agency and CMHC, and the OAS table for January to March 2027.
- The Financial Consumer Agency's page says insurance stops at $1 million, while CMHC and the Department of Finance say below $1.5 million since December 15, 2024. CMHC's rule is used because it is the insurer. Recheck when the agency updates its page.
- RRSP or TFSA uses the full tax calculation for one person with no other credits, on the newest table for both dates. Under 1% either way is shown as "about the same".
- Quebec is not in the RRSP or TFSA list, because its provincial tax is not built. The QPP has its own rules and is not in the pension tool.

**What changed (`/changes`), 2026-12-31.** A public page on how fresh the figures are: amounts due for a new check, figures that change next, programs starting and ending, the state of each tax table, and the last check dates. It is worked out from the records when the site is built (`apps/web/lib/changes.ts`), so nobody writes it by hand. Tax credits are not listed as due when their tax year ends, because that return is filed afterwards. Manitoba's table is left out, as elsewhere.

Not done from the audit's "not audited" list: a second person's check of all program records, tax results outside Ontario against an official calculator, real phones and other browsers, a screen reader pass. They stay under "Owner tasks".

## Owner tasks

1. Done: the repository and GitHub Pages are set up. Still open: allow Actions to open pull requests, for the weekly page reading.
2. Later, when accounts are built: create a Vercel account and confirm its terms allow this project.
3. Download the Revenu Québec documents listed in `docs/manual-checks.md`.
4. Before Phase 5: get written confirmation from Supabase that backups stay in Canada, and from Vercel about where logs and cached data are stored.
5. Compare one paycheque for each of the ten new provinces and territories with CRA's online payroll calculator for 2027, and look up why Manitoba's thresholds differ between the 2027 payroll guide and CRA's page of 2026 rates.
6. Decide whether to rename the GitHub repository from canspend to match CanWealth. The link changes if you do.
7. Decide whether to give the site its own domain. It costs money each year, and it is the only full cure for the shared-address privacy limit.
8. Read the site with a screen reader and on a real phone, in Safari, Firefox and Edge.

## Open questions

- Ontario has not published the LIFT credit for 2027. Add it to `data/tax/2027/on.json` when it is, and remove the note in the calculator.
- The Canada Apprentice Loan page confirms $4,000 for each period of technical training; the limit of five periods comes from the record's earlier sources and is not on that page.
- Before launch, check the name "CanWealth" for trademarks and an available domain, and confirm the owner holds the rights to the logo.
- Supabase marks passkeys as experimental. Recheck in Phase 5, or use another sign-in tool.
- Automatic failover on Vercel can move functions outside Canada. Confirm it can be turned off.
- When the 2026 T1 and ON428 are published (early 2027), replace the provisional 2026 rates and rerun the form checks.
- Budget 2026 proposes to replace the Canada workers benefit from 2027. It is not law, so the current amounts are used. Recheck in Phase 13.
- Before publishing, decide with the tax reviewer how to word the Indian Act tax exemption record.
- `data/official-hosts.json` lists government domains that were not each checked against a government page. Confirm each when its jurisdiction is researched.

## Pages for the owner to check

- Federal program pages that did not open: see the table in `docs/manual-checks.md`.

- Revenu Québec guide TP-1015.F-V: https://www.revenuquebec.ca/en/online-services/forms-and-publications/current-details/tp-1015.f-v/ (refused automated access with error 403 on 2026-12-30).

- Justice Canada's law site, laws-lois.justice.gc.ca, refused automated access with error 403 on 2026-12-30. Eligibility therefore comes from the agencies' own pages. The Canada Disability Benefit Regulations (SOR/2025-35) may give the missing thresholds.

- The searches could not open some pages of Indigenous Services, Crown-Indigenous Relations, Natural Resources, Agriculture, Justice, Public Safety and Transport Canada. The full lists are under `blocked` in the files in `docs/research/`. Some only timed out and can be retried; do not work around those that refused.

## Suggestions outside the spec

None yet.
