# Canadian budgeting and benefits platform: product and engineering spec

You are the lead engineer. Build this to the standard of a national bank or a large tax software company: accurate, secure, polished and maintainable. People will make rent, tax and family decisions from what it shows, so a wrong number is worse than a missing one.

## 1. Product

A public website for personal income and household budgets. A person in Canada, whether single, in a couple or in a family, creates an account, describes their household, and gets four answers:

1. **What do I keep?** Tax, CPP/QPP, EI and QPIP on their gross personal income, take-home pay per paycheque, and expected refund or balance owing, for each adult and for the household.
2. **What am I missing?** The federal, provincial and territorial benefits, credits, deductions, grants and rebates they are likely eligible for, what each is worth to them, and the exact forms, documents and links needed to claim it. This includes missed claims from past years and money already owed to them.
3. **Where should it go?** A monthly budget for rent, utilities, groceries, gym, debt and other spending, plus savings plans for large purchases.
4. **How do I get ahead?** Subscriptions and bills to cut, debts to clear, and plans for a home, a windfall, a family or retirement, with a path that takes a child from first savings through university, college or trades to a first job.

The main problem to solve is money that goes unclaimed because people do not know it exists, do not file a return, or never apply. Users range from students to retirees. Assume they have never read a tax form.

**What makes it different.** Free and paid sites already list benefits people may qualify for, and other apps already budget and track subscriptions. This product must do what those lists do not: calculate what each program is worth to this household, combine programs correctly, follow each claim until the money arrives, and then put that money to work in the budget. It must also stay useful for life, from a family saving for a newborn to that child's first year of university and beyond. When choosing between two designs, favour the one that gets more people from "likely eligible" to "received".

**Not in v1:** filing returns, collecting SINs, bank linking, moving money, cancelling or negotiating bills on a user's behalf, credit scores, investment recommendations, municipal programs (link to 211.ca), native mobile apps, corporate tax, separate logins for partners sharing one household.

**Planned for later, so do not block them in the design:** bank connections, more languages, partner and helper logins, a version for community agencies and employers, receipt scanning, municipal programs, app store versions.

## 2. Rules for every phase

**Accuracy**
- Deterministic, tested code reading versioned data files produces every tax, eligibility and budget result. No language model calculates, decides or explains a user's result at runtime.
- Never write a rate, threshold, amount, date or eligibility rule from memory. Each needs an official source URL and the date checked. If no official source confirms it, mark it unverified and do not publish it.
- Only official sources are evidence: federal, provincial and territorial governments, their legislation, Crown corporations, and program administrators named on a government page. News and tax blogs can help find a program but cannot confirm one. For how to cancel a subscription, use the company's own help page. For a school's costs, deadlines and awards, use the school's own site.
- Announced measures that are not yet law have status `proposed` and are never shown as available.
- Say "likely eligible", never "you qualify". Label amounts as estimates and show whether confidence is high, medium or low, with the one answer that would improve it.
- Every number shown to a user has a "How we got this" view listing the inputs, steps, tax year and source.
- Store money as integer cents and rates as decimal strings. Do not use floating point for money.

**Security**
- Meet OWASP ASVS Level 2 (current version). Keep a threat model in `docs/threat-model.md` and update it when a phase adds a new data flow.
- Enforce per-user access in the database with row-level security, and test it.
- Encrypt data in transit and at rest. Add application-level encryption for disability, Indigenous identity and immigration answers.
- Offer passkeys and two-factor authentication. Rate-limit sign-in, prevent account enumeration, and provide a safe way to recover an account when a device is lost.
- Keep secrets out of the repo. Scan dependencies and secrets in CI. Keep development and production separate, and never use real people's data outside production.

**Privacy**
- Never request or store a SIN, CRA login or bank login.
- Host the database, backups and server functions in Canada. Confirm that each provider offers this before committing to it.
- Collect only what a calculation needs. Explain why each question is asked.
- Send no profile or budget data to analytics, logs, advertisers or any AI service.
- Ask only for the partner and child details a calculation needs, use first names or nicknames, and have the user confirm the partner agreed to share them.
- Follow the Privacy Commissioner of Canada's Children's Privacy Code (October 2026). Children and teens under 18 have no accounts, and their tools need no name, send nothing to the server, and contain no ads, profiling, leaderboards or pressure to keep using them.
- Provide data export and full account deletion.
- Meet PIPEDA and Quebec's Law 25, including breach reporting. Bill C-36 (tabled June 2026) would replace the privacy part of PIPEDA; check its status before launch.

**Content**
- Support English and French from the first screen, meet WCAG 2.2 AA, and design for phones first.
- Write original plain-language summaries and link to the official page. Canada.ca terms restrict commercial reproduction of its text and any use of government symbols. State that the site is independent of government.

**Working with the owner**
- The owner may not be a developer. Explain plans, choices and problems in plain language, recommend one option, and give step-by-step instructions for anything only the owner can do.
- State the cost and get approval before using any paid service.
- At the end of each phase with something to see, give the owner a preview with sample households and three things to try. Fix what they report before moving on.

**Working method**
- Do one phase per session, or one jurisdiction per session in phases 3 and 12. Present a short plan and wait for approval before building.
- Prove completion with test output or screenshots. Never weaken a test to make it pass.
- If a requirement is impossible, or a source contradicts this spec, stop and say so. If only an owner task is missing, such as an account or key, record it in `docs/PROGRESS.md`, continue locally and do not invent a substitute.
- If a government site blocks automated access, do not work around it. List the page for the owner to check.
- Do not add features outside this spec. Suggest them in `docs/PROGRESS.md`.
- Give web research to subagents that write to files and return only a brief status, so page text stays out of the main session.
- Before closing a phase, have a separate subagent review the changes against this spec and report only gaps that affect accuracy, security or requirements.

## 3. Households

Every calculation starts from a household model. Never assume a user is single, married or a parent, and never treat a couple as two unrelated people.

| Household | What must be handled |
|---|---|
| Single adult | Own income only, including adults living with parents or roommates |
| Couple, married or common-law | Two returns, family net income, one or two earners, credits that move between partners |
| Two-parent family | Child benefits, childcare claim, which parent applies |
| Single parent | Credits for an eligible dependant, child benefits on one income |
| Separated or divorced | Status date, support paid or received, custody share, no use of the former partner's income after separation takes effect |
| Shared custody | Each parent assessed on their own household income |
| Blended family | Children of either partner, each with their own custody arrangement |
| Senior, single or couple | OAS, GIS, CPP/QPP, pension income splitting, survivor benefits |
| Widowed | Survivor benefits, status change, the year of death |
| Supporting an adult | Parent, adult child or relative with a disability; caregiver credits |

**Rules**
- Tax is calculated per person. Many benefits are calculated per family, and some per child. Each program record states which.
- Use CRA's definitions and explain them in plain words. A couple is common-law after 12 continuous months living together, or sooner if they have a child together. A separation counts after 90 days, dated back to the day they began living apart. For the Canada Child Benefit, shared custody means 40% to 60% of the time with each parent, and each receives half of what they would get with full custody, based on their own family income.
- Some provincial programs define partner, family or dependant differently. Use each program's own definition.
- Partners who live apart for work, school, health or immigration reasons are usually still a couple. Ask the reason before treating them as separated.
- When partners may choose who claims something, such as medical expenses, donations or split pension income, compare the allowed options and show the best one. When a rule fixes the claimant, follow it: childcare usually goes to the partner with the lower net income.
- Adult children, parents and roommates have their own taxes. Include them only as dependants or cost sharers, and suggest they create their own account.
- When a birth, marriage, separation, death, move or 18th or 65th birthday changes the result, show what changes, whom to notify and by when. Late reporting can lead to benefits having to be repaid.
- Treat all couples and parents the same regardless of gender, except where an official application rule differs. In that case, explain the rule.

**Personal income covered:** salary, hourly pay, tips, overtime, bonuses, commission, several jobs, self-employment and gig work, EI, workers' compensation, social assistance, CPP/QPP, OAS, GIS, private pensions, RRSP and RRIF withdrawals, scholarships, rental income, interest, dividends, capital gains, support payments and foreign income. For each type, record whether it is taxable, whether it counts toward net income, and whether CPP/QPP and EI apply.
- Accept hourly, weekly, monthly or annual amounts, irregular income, and jobs that start or end during the year.
- With several jobs, tax withheld is often too low because personal credits apply to only one job, while CPP/QPP and EI may be overpaid. Show the likely year-end result.

## 4. Money situations

People's finances change, and no two are the same. During onboarding, show a short "What applies to you?" list drawn from this table. Each choice turns on only the questions, budget lines, programs and guidance it needs. Users can switch a situation on or off at any time.

| Situation | What the app must handle |
|---|---|
| Inheritance, life insurance or gift | Generally not taxed when received, but later income from it is. Inherited registered plans, property and foreign assets have their own rules. Link executors to official help |
| Lottery, gambling or prize | Generally not taxed for individuals, but income earned on the money is. Flag exceptions such as gambling as a business or prizes tied to work |
| Severance, settlement, back pay or tax refund | Check the tax treatment of each. Never budget it as regular income |
| Renting a home | Rent, insurance, utilities, moving costs, renter credits and benefits |
| Buying a home | Down payment, closing costs, land transfer tax, mortgage insurance, full monthly cost, and first-time buyer programs |
| Owning a home | Mortgage, property tax, insurance, condo fees, repairs, renewal date, extra payments, home equity loans |
| Renting out a room or property | Income less allowed expenses, mortgage interest treated separately from principal, tax set-aside, and tax on a later sale |
| Selling or owning a second property | The sale of a main home must still be reported. Homes owned for less than 365 days and second properties are treated differently |
| Debt | Credit cards, student loans, car loans, lines of credit, payday loans, money owed to CRA, and free credit counselling |
| Investments | Interest, dividends, capital gains and losses, crypto, and employee shares, for tax only |
| Work changes | Job loss, second job, parental or sick leave, disability, starting a business, returning to school |
| Family changes | New baby, wedding, separation, elder care, supporting relatives, death of a partner |
| Newcomer | Date of arrival, foreign income, first-year benefits |
| Retirement | Pension timing, registered plan withdrawals, reduced income |
| Child heading to university, college or trades | Savings grants, total cost, aid, awards, deadlines and moving out |
| Student or apprentice | Aid, tuition, uneven income through the year, part-time work, credits, and loan repayment |
| Vehicle, travel or other large purchase | Total cost, savings plan, related credits and rebates |
| Money trouble | Protect rent, food, utilities and medicine first, then link to free help |

**Rules**
- For any one-time money, answer two separate questions: is it taxed, and does it affect benefits? Money that is tax-free can still count under a provincial income or asset test.
- For a windfall, offer a neutral checklist: set aside any tax, check benefits, clear costly debt, build an emergency fund, fund goals. Let the user divide the amount and see the effect. Warn about scams.
- **Everything is customizable.** Users can add, rename, reorder, hide, pause and delete any income, category, bill, subscription, debt, asset, property or goal, and hide dashboard sections. Offer undo. When something with history is deleted, ask whether to move or remove that history.
- **Unlisted situations.** Every list includes "Something else". Ask in plain words whether it is money in, money out, something owned or something owed, how much and how often. Include it in the budget, leave it out of tax and eligibility results, say so clearly, and link to official help. Never guess how it is taxed.

## 5. How the calculations fit together

This order matters. Most errors in this kind of product come from mixing up these steps.

1. **Income.** Track three years: the current year's expected income, for take-home pay and budgeting, and net income for each of the two years before it, for benefits. Many benefits run July to June, so payments from January to June use the return from two years earlier, and payments from July use last year's. Do this for each partner. If the user does not know a figure, estimate it and say so.
2. **Net income.** Gross income, net income and taxable income are different numbers. Deductions such as RRSP contributions, union dues and childcare reduce net income, which can raise income-tested benefits.
3. **Tax.** Couples file separately but affect each other, so calculate both partners together, including transferable credits and family net income. Annual provincial tax follows the province of residence on 31 December. Paycheque withholding follows the province of employment, usually where the workplace they report to is located, so someone living in Gatineau and working in Ottawa needs both.
4. **Program value.** Value a deduction or credit by running the tax and benefit calculations with and without it and taking the difference, because a deduction can also raise benefits. A non-refundable credit is worth nothing to someone who owes no tax.
5. **No double counting.** Anything already included in the refund estimate cannot also appear in the unclaimed total. Programs that exclude each other are never added together. Loans are never counted as income, savings or unclaimed money. If one program reduces another, such as social assistance, show the net gain. If a benefit is automatic after filing and the user has filed, assume they already receive it unless they say otherwise.
6. **Gateways.** Some steps unlock others: filing a return, approval for the Disability Tax Credit, opening an RESP. Show the gateway first, with everything it unlocks.
7. **Past years.** Missed deductions and credits can often be claimed for earlier years. CRA accepts most change requests for the previous 10 calendar years. A return change cannot be used to apply for a benefit, so use that benefit's own late-application rules. Ask which years the user filed and what applied to them then, and use each year's own rules. Where past rules are not in the data, say the program may be claimable and link to the process without giving an amount.
8. **Budget.** Spendable income is the cash each adult actually receives from all sources after withholding, less money set aside for tax not yet withheld. Self-employed people, landlords and people with several jobs need that set-aside, and may owe instalments. Add benefits already being received. Show unclaimed benefits and expected refunds separately and never budget them.

## 6. Architecture

Use TypeScript in strict mode, Next.js, Postgres, Vitest and Playwright. Propose a change only for a concrete reason.

```
data/tax/<year>/<jurisdiction>.json        rates, brackets, credits, contributions
data/programs/<jurisdiction>/<id>.json     one benefit, credit or deduction per file
data/excluded.json                         programs left out, with the reason
packages/tax-engine                        pure functions that return a result and its steps
packages/eligibility                       pure functions that return a result and its reasons
packages/budget                            pure functions: budgets, goals, mortgages, debts, forecasts
data/merchants.json                        company names, cancellation pages and dates checked
apps/web                                   website and accounts
scripts/                                   validation and update jobs
docs/PROGRESS.md                           phase status, decisions, open questions
```

**Program record:** `id`, `name` (en/fr), `formerNames`, `jurisdiction`, `agency`, `type` (benefit, refundable credit, non-refundable credit, deduction, grant, rebate, registered plan), `status` (active, upcoming, proposed, closed), `effectiveFrom`, `effectiveTo`, `eligibility` (machine-readable rule tree), `inputsNeeded`, `assessedOn` (person, couple, family or child), `claimant` (who applies or claims), `definitions` (where partner, family or income differ from CRA's), `amount` (formula, range or unknown), `incomeYearUsed`, `delivery` (automatic after filing, or application needed), `claim` (below), `deadline`, `lookback`, `excludes`, `reduces`, `unlocks`, `sources` (URL, date checked, the fact it supports), `verifiedOn`, `reviewStatus`.

**Claim record**, required for every active program:
- `steps`: numbered actions in plain language, from start to money received.
- `applyUrl`: the official page where the claim is made. If it is automatic, say what triggers it.
- `forms`: number, title, official page URL, and who completes each part (applicant, partner, doctor, school, employer, landlord). Link to the form's page rather than its PDF, because PDF addresses change.
- `documents`: each item needed and where to get it.
- `submitTo`, `phone`, `processingTime`, and what to do if refused.
- `barriers`: alternatives for people without online access, a fixed address, a bank account or standard ID, where the agency offers one.

A jurisdiction goes live only when its tax tests and program verification pass. Until then, its residents see federal results and a clear notice.

## 7. Phases

Phases 1 to 11 deliver a complete product for federal, Ontario and Quebec. Quebec runs its own tax system, so it tests the design before the other 11 jurisdictions are added.

### Phase 1: Foundation
Ask the owner for the product name, monthly hosting budget, whether the service will be free or paid, what would be free if anything is paid, and whether visitors may see a quick estimate before creating an account. Then scaffold the repo, validated data schemas, CI, the threat model and a preview deployment.
- Write a `CLAUDE.md` under 40 lines with only the commands and rules that cannot be inferred from the code.
- Create `.claude/skills/program-research/SKILL.md` from the Phase 3 procedure.
- Create `.claude/skills/next-phase/SKILL.md` with `disable-model-invocation: true`. It reads sections 1 to 6, the current phase only, and `docs/PROGRESS.md`, then plans the next unfinished phase, jurisdiction or batch, waits for approval, builds it, proves it, updates progress and commits.
- In `.claude/settings.json`, add permission rules that deny reading `.env` and secrets files and ask before pushing or deploying. Add a hook that blocks a commit when checks fail.

**Done when:** one command runs typecheck, lint, tests and data validation; CI runs it on every pull request; a data file without a source fails validation.

### Phase 2: Tax engine
Cover every income type and household type in section 3. Keep two calculations separate:
- **Paycheque withholding:** CRA guide T4127, which publishes rates as CSV, and Revenu Québec guide TP-1015.F-V.
- **Annual tax:** the T1 return and schedules, provincial 428 forms and Quebec's TP-1. Withholding formulas are not a substitute.

Support at least two tax years from the start: the year whose return is due next, and the current year for paycheques and budgeting. If a year's official forms are not published yet, use announced figures from government sources, label the result provisional, and list it for update.

For any one year, the difference between tax withheld and annual tax gives the expected refund or balance owing. Handle Quebec's QPP, QPIP, reduced EI rate and federal abatement, both halves of CPP/QPP for self-employed people, and income-based repayments of OAS and EI.

**Done when:** each jurisdiction has at least five cases within $1 per pay period of CRA's payroll calculator (PDOC) or Quebec's WebRAS, and two annual cases within $1 of a line-by-line calculation on the official forms. Household cases cover a single adult, one-earner couple, two-earner couple, single parent, shared custody, senior couple splitting pension income, self-employed person, person with two jobs, and person living and working in different provinces. Property tests confirm that swapping the two partners gives the same household total, tax before refundable credits is never negative, contributions stop at annual maximums, and results are continuous at bracket edges unless an official rule creates a step. If you cannot operate a government calculator, write the exact inputs to `docs/manual-checks.md` for the owner, leave the jurisdiction disabled, mark the phase "waiting on owner checks" and allow the next phase to start.

### Phase 3: Benefits research
For each jurisdiction, federal first. Work in batches of about 15 programs and commit after each batch, so a session can stop and resume without losing work or repeating research.
1. **Discover.** Run three separate searches of official sources and combine the results:
   - **By person:** children, adoptive and foster families, separated parents, students, apprentices and parents saving for education, youth leaving care, people with disabilities, caregivers, low-income workers, gig and self-employed workers, tradespeople, teachers, emergency volunteers, truck drivers, unemployed people, social assistance recipients, seniors, survivors and estates, veterans, Indigenous peoples, refugees, newcomers, temporary residents, renters, homeowners, landlords and first-time buyers, farmers and fishers, northern and rural residents, people without housing, and people leaving prison.
   - **By agency:** every benefits page of each federal department and provincial or territorial ministry, including utility, drug, dental, vision, child care, housing, training and home energy programs.
   - **By form:** every deduction and credit line on the T1, its schedules, the provincial 428 and 479 forms, and Quebec's TP-1.

   Repeat until a full pass finds nothing new, up to three passes. If the third still finds programs, report that and ask the owner whether to continue.
2. **Record.** Create one file per program, including the full claim record. Take eligibility from legislation or the administering agency.
3. **Verify.** Give a separate subagent the program name and source URL, but not the recorded values. It extracts the rules independently. A mismatch goes back to step 2.
4. **Check coverage.** Every entry in the federal Benefits Finder (canada.ca/benefits-finder) and every program on CRA's page for the province must be in the catalogue or in `data/excluded.json`. For Quebec, also check the program lists of Revenu Québec and Retraite Québec. So must every line found in the search by form. Use benefitswayfinder.org only to spot gaps; do not copy it.
5. **Test the links.** Open every application, form and document link. Confirm that it loads, is official, and is the current version for that program.
6. **Add money already owed.** Include the official searches for uncashed CRA cheques, Bank of Canada unclaimed balances, and provincial unclaimed property where it exists. The app cannot see these amounts, so show the steps and never estimate a value.

These facts were checked on 30 December 2026. If research disagrees with one, find out why before continuing:
- The GST/HST credit became the Canada Groceries and Essentials Benefit in July 2026.
- The base CPP rate for employees falls to 4.75% on 1 January 2027. T4127 edition 124 applies from that date.
- The Canada Learning Bond pays up to $2,000 into an RESP for children from low-income families. Eligible people aged 18 to 20 can claim it themselves. In April 2028 the age limit rises to 30 and automatic enrolment begins for children born in 2024 or later.
- The first-time home buyers' GST/HST rebate is law and has accepted applications since March 2026. Older copies of the CRA page call it proposed, so always check the date a page was last modified.
- Education savings grants for a child aged 16 or 17 require, by 31 December of the year they turn 15, at least $2,000 in RESP contributions, or at least $100 in each of any four years. The money must not have been withdrawn.
- For studies starting on or after 1 August 2026, Ontario's student aid pays more as loans and less as grants. Older grant figures are wrong.
- Higher federal student grants are extended through the 2026-27 school year only. Recheck them for each school year.

**Done when:** every published record passes validation and independent verification and has a full claim record with working links, unverified records are unpublished and listed, coverage gaps are zero, and `docs/research-report.md` lists counts, unverified items and rules too discretionary to encode.

### Phase 4: Eligibility engine
Evaluate each condition as true, false or unknown, and return one of:
- **Likely eligible:** every condition is met.
- **Need more information:** name the question that would settle it.
- **Not eligible:** give the reason and, where useful, what would change it.

Rank by value to the user, then deadline. Project the next 12 months for known events such as a child's birthday or the user turning 65.

**Done when:** every program with conditions has a passing, failing and unknown test, plus boundary tests for each age and income limit. At least 30 household personas, together covering every household type in section 3, every situation in section 4 that affects tax or benefits, and every group in the Phase 3 search by person, match expectations written before the code runs.

### Phase 5: Design system, accounts and onboarding
Show two distinct visual directions and build the one the owner picks. It should feel calm, modern and trustworthy, with readable numbers, one main action per screen, and designed loading, empty and error states. Avoid stock templates, generic gradients and decorative charts.

Account holders must be 18 or older. Parents enter details for their children, and teens use the public tools in phase 10.
- **Question coverage:** build the question list from every `inputsNeeded` in the catalogue, so no program depends on something the app never asks. Order questions by how many programs each one could settle, and skip those that cannot change a result.
- **Required at sign-up:** for each adult, birth date, gross income by type and pay frequency, province of work if different from home, and which recent years they filed a return; for the household, province or territory of residence, marital status and its start date, each dependant's birth date and custody share, and which common benefits they already receive.
- **Asked only when a program needs it:** net income for the years benefits use, disability, caregiving, Indigenous identity, immigration status, veteran status, tuition, childcare, medical costs, rent, home purchase, remote or northern residence, workplace pension, union dues, RRSP or FHSA contributions, and anything else the catalogue requires. These are optional. Get separate consent for sensitive answers.
- **Situations:** the "What applies to you?" list from section 4, skippable and editable later.
- **Adapt the questions.** A single person never sees partner questions, and a person without children never sees child questions. Save progress at every step and let users update their household at any time.

If returns are unfiled, make filing the top result and link to CRA's free filing options and free tax clinics.

Say clearly when a situation is not supported, such as non-residents, bankruptcy or a deceased person's return, and link to official help.

**Done when:** a single user reaches results in under three minutes and a family of four in under six on a phone, tests prove one user cannot read another's data, and deletion removes every live row, with the backup expiry period documented.

### Phase 6: Budget and goals
- Support an individual budget and a household budget. Couples can mark income and expenses as mine, theirs or shared, and split shared costs equally, by income or by a custom share. Roommates can enter only their share of rent and bills.
- Suggest a starting split from income, household size and fixed costs, with a template for each household type. Apply the customization rules in section 4 everywhere. The total always reconciles to income.
- Convert weekly, biweekly, semi-monthly and annual amounts correctly. Spread irregular bills across the year.
- Goals take a target, date and current savings, and return the monthly amount needed. When goals exceed available money, show the shortfall and the choices.
- Include an emergency fund, spending entry, and import of CSV and OFX bank files, read in the browser. Save only the transactions the user keeps. Suggest categories by rule and remember corrections.
- Add what-if scenarios: a raise, second job, job loss, parental leave, new child, moving in together, separating, retiring, moving to another province or an RRSP contribution. Rerun tax and benefits together, so a raise shows what remains after higher tax and reduced benefits.
- Explain registered plans factually when relevant to a goal. Do not recommend investments.

**Done when:** calculations have unit tests, and a Playwright test runs from sign-up to a saved budget with one goal for a single person, a couple and a family. Adding, renaming, hiding, deleting and undoing work for every item type without breaking the totals.

### Phase 7: Bills, subscriptions and savings
- Find recurring charges in imported transactions by company, amount and timing. Ask the user to confirm each one. They can also add them by hand.
- List every subscription with its monthly and yearly cost, next charge, and whose it is. Flag price increases, duplicates, free trials about to end, and anything the user marks as rarely used.
- For each one, let the user keep, pause, share or cancel. Cancelling opens the company's official cancellation page with steps and a reminder to confirm it stopped. Never ask for the user's login to another company.
- Show a bill calendar with low-balance warnings based on expected income and bills.
- Suggest ways to save based only on the user's own data, such as unused subscriptions, bank fees, high-interest debt, and home energy rebates or low-income discounts from the catalogue. Show the yearly saving and let the user send it to a goal.
- Payment never affects what is suggested or how it is ranked. Label any paid placement clearly.
- Keep imports behind one interface, so accredited open banking can be added later without rebuilding. Canada's Consumer-Driven Banking Act passed in March 2026 but is not fully in force; check its status and accreditation rules first.

**Done when:** on a labelled set of synthetic bank files covering weekly, monthly, yearly and changing amounts, detection finds at least 95% of recurring charges with no more than 5% false matches, and nothing is added without the user confirming it.

### Phase 8: Property, debt, windfalls and the future
- **Mortgage and home:** payment, interest, amortization, payment frequency, extra payments, renewal at a different rate, and comparison of renting with buying. Fixed-rate mortgages in Canada normally compound twice a year; variable rates can differ, so ask. Point to the lender for exact penalties.
- **Buying a home:** full upfront and monthly cost, with the buyer programs from the catalogue applied.
- **Rental property:** cash flow and taxable income shown separately.
- **Debt:** compare highest interest first with smallest balance first, showing the payoff date and total interest for each.
- **Windfalls:** the checklist and divider described in section 4.
- **Net worth:** everything owned and owed, entered by the user and tracked over time.
- **Looking ahead:** a 12-month cash forecast and long-term projections for retirement, education, a home or any custom goal. Users can edit every assumption, such as inflation, raises and growth. Show a range, not one number, in today's dollars.
- **Records and protection:** a checklist for wills, powers of attorney, beneficiaries and insurance, linking to official provincial information.

**Done when:** mortgage results are within $1 of the Financial Consumer Agency of Canada's calculator for ten cases (use `docs/manual-checks.md` if you cannot operate it), debt and projection formulas have unit tests, and every row in the section 4 table has a working path from selection to a useful result.

### Phase 9: Tax time and staying on track
- **Tax-ready summary:** a printable list of the slips to expect, the deductions and credits to claim with their line numbers, who should claim each one, and documents to gather. The user can take it to tax software, a free tax clinic or an accountant.
- **Deduction log:** record medical, childcare, donation, moving, tuition, work and self-employment expenses as they happen, with the amount, date and where the receipt is kept. Do not store receipt images in v1.
- **Check my pay:** compare a pay stub with the expected deductions and explain differences. Where credits are missing from the employee's TD1 form, or form T1213 could reduce tax taken from each paycheque, explain the steps.
- **Money from work and savings plans:** ask about unused employer matching, health spending accounts and workplace benefits. Show education savings grants still available for each child. Track TFSA, RRSP, FHSA and RESP room from figures the user enters from official statements, and warn before an over-contribution.
- **Calendar:** filing and payment deadlines, instalments, benefit payment dates, renewals and claim deadlines, with export to phone calendars.
- **Claim tracker:** not started, gathering documents, submitted, waiting, approved, refused, received. Remind the user when the normal processing time has passed. If refused, show the review or appeal steps and deadline. When money arrives, record it and offer to send it to a goal.
- **New money alerts:** rerun eligibility for each household when an approved program change, birthday or household update could change the result. Messages say only that there is something new to see.
- **Monthly check-in:** five minutes to confirm income, review spending and bills, move leftover money to a goal, and take one next action. Show progress without shame or pressure.

**Done when:** a sample household can go from a likely-eligible program to money received and allocated in the budget, every deadline comes from a sourced data file, and a Playwright test covers a refused claim and an over-contribution warning.

### Phase 10: Kids, students and university
Help families save early, teens prepare, and students finish with as little debt as possible. Treat university, college, CEGEP, trades and apprenticeships as equal choices.

| Stage | What the app does |
|---|---|
| Birth to 12 | RESP setup, savings grants and learning bond, a cost projection, and simple money activities a parent and child do together |
| 13 to 15 | Allowance and savings goals, first bank account, and a clear warning before the age-15 grant deadline passes |
| 16 to 18 | First job and pay stub, first tax return, awards checklist, cost comparison, and a month-by-month plan of application, aid, award and housing deadlines |
| Moving out | A readiness checklist covering ID, health coverage, tenant insurance, lease basics, a starter budget, groceries, credit cards, scams and where to get help on campus |
| During studies | Student budget, aid tracker, tuition credits, renewals and part-time work |
| Finishing | Repayment plan, repayment assistance, loan forgiveness programs, first full-time pay and workplace benefits |

**Compare options.** For each school and program, enter or look up tuition, fees, books, housing, food and travel. Compare living at home, in residence and off campus. Show the full cost to graduation, less grants, awards, savings and expected earnings, then the likely debt and monthly payment. Do not rank schools or predict admission.

**Student aid.**
- Explain in plain words what is a grant and what must be repaid, including when a grant can turn into a loan, such as after dropping out or going part-time.
- Research the federal program and each province's own system. Quebec runs its own loans and bursaries. Most other provinces combine federal and provincial aid. Confirm the arrangement for each territory.
- Do not imitate the full assessment. Link to the official estimator, let the user enter its result, and calculate only grants whose rules are published in full.
- Show how parent income, student earnings, savings and awards can change aid.
- Cover mature students, students with children or disabilities, Indigenous students, former youth in care, part-time students, apprentices and international students.

**Student budget.** Aid, RESP money and summer earnings arrive in lumps. Spread them across the school year, show the safe amount to spend each week, and warn early if the money will run out before the term ends.

**Tax for students.** Handle tuition credits used, transferred or carried forward, which RESP payments are taxed in the student's hands, awards, moving costs and loan interest. Compare transferring tuition with carrying it forward for the whole family.

**Awards.** List government awards and link to the official awards page of each public university and college in the live provinces. Track deadlines, documents and results. Warn about any award that charges a fee to apply.

**How each age uses it.** Parents plan in their own account. Teens use a public "Get ready" area with short lessons, checklists and calculators that save only in their own browser, with a print option. At 18 they can open their own account, and a parent can hand over the education plan if both agree.

**Done when:** tested sample families cover a newborn, a child turning 15, a grade 12 student in Ontario, a CEGEP student in Quebec, an apprentice, a student with a disability and a graduate repaying loans; the weekly amount never lets a sample student run out before term ends without a warning; loans never appear as money gained; and a test proves the teen area sends no entered data to the server.

### Phase 11: Results and dashboard
The home screen answers the four questions in section 1, each with one next action. Couples and families can switch between each adult and the whole household. Each benefit page shows value, who should claim it, why they matched, deadline, date verified and the full claim record as a checklist the user can tick off, print or save. Group everything into one claim plan ordered by gateway, deadline and value. Users can mark a program as claimed, already receiving or not for me. The unclaimed total counts only likely-eligible programs not already received. Offer opt-in reminders that contain no financial details. Show the total the household has actually received since joining.

Also build:
- **Public program pages:** one page per program in English and French, readable without an account and findable by search engines, with an optional short check that stores nothing.
- **Installable web app** with a plain-language glossary, a guide to finding figures on a notice of assessment, a way to contact support, and a "Report a mistake" link on every result.
- **Scam protection:** link only to checked official addresses, and remind users that the service never asks for a SIN, a bank password or a share of their benefits.
- **Owner console:** mistakes reported, unlisted situations by type, beta counts and system health. It needs two-factor authentication and cannot show anyone's personal or financial details.

**Done when:** main screens pass automated accessibility checks, work at 360 px wide, load their main content within 2.5 seconds on a mid-range phone, and are complete in both languages. Public pages load without an account and store nothing, and tests prove the owner console cannot reach personal data. Mark French text that needs a human translator.

**Then run a private beta** before Phase 12. First, enable only jurisdictions whose owner checks are finished, recheck every published source and link, complete a security review, test account deletion and backup restore, and have the owner approve a beta privacy notice and consent form. Then have the owner run ten sample households through the leading Canadian benefit finders and budgeting apps by hand and compare them on programs found, accuracy against official sources, clarity of next steps and time taken. Research any program they found that this product missed, using official sources only, and never copy their content. The beta starts once this product is at least as good on every measure and better on accuracy and next steps.

Invite 10 to 20 people in Ontario and Quebec, including singles, couples, single parents, families, students, parents of teens and seniors with different incomes. Watch where they get stuck, note any situation the app did not handle, compare results with their real tax returns where they agree to check them, and fix what fails. Record only counts such as sign-up completed, claim started and claim completed, with no amounts or personal details.

The measure of success is the number of people who report receiving a benefit, credit or refund they were not getting before. Also track the share of likely-eligible programs that reach submitted and received, and the share of people who return each month.

### Phase 12: Remaining 11 jurisdictions
Repeat phases 2 to 4 for one province or territory per session, and add its student aid and school awards from phase 10. Do not change shared code without rerunning every existing jurisdiction's tests.

**Done when:** each jurisdiction meets the phase 2, 3 and 4 criteria.

### Phase 13: Keeping it current
- **Weekly job:** fetch every source URL and compare its meaningful text with the last version. A failed fetch is "not checked", never "unchanged".
- **Subscription pages:** check the links in `data/merchants.json` in the same job.
- **Broken links:** a dead application or form link is an urgent alert. Show the agency's main page and phone number until it is fixed.
- **On a change:** draft a data update as a pull request with the old value, new value and source. The owner approves it in the owner console, where each change is explained in plain words with a link to the source and the number of households affected. Nothing is published automatically.
- **Isolation:** treat fetched pages as untrusted. The job cannot reach user data, production secrets or the merge permission.
- **Scheduled reviews:** 1 January and 1 July tax changes, November indexation, quarterly OAS amounts, student aid rules each spring, and federal and provincial budgets.
- **Staleness:** after 90 days without a successful check, hide the amount and show that it is being re-verified.
- Set a monthly cap on AI spending and alert the owner to failures. Notify affected users only after an approved change.

**Done when:** a simulated source change opens a correct pull request, a simulated outage is reported as not checked, and a stale record displays correctly.

### Phase 14: Launch
Run a security review, load test, backup restore test and every persona on production, using test accounts that are deleted afterwards. Add uptime and error monitoring, a rollback procedure and a breach response plan. Publish a methodology page. If the owner chose a paid plan, add a hosted checkout, never handle card numbers directly, charge the correct sales tax, warn before a trial ends, and make cancelling as easy as signing up. Draft the privacy policy, terms and estimate disclaimer for a lawyer, who should also confirm the minimum user age for each province. Deploy to the owner's domain with access limited to invited users. Open it to the public only after the owner confirms the sign-offs below.

**Done when:** every check passes on the live URL and `docs/PROGRESS.md` lists what the owner must do personally: accounts, billing, domain, legal review, independent penetration test, French review, and sign-off by a Canadian tax professional.
