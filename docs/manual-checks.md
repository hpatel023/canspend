# Manual checks

Things only a person can check. Record the result and date beside each one.

## 1. Quebec payroll (Revenu Québec)

Revenu Québec's site refuses automated access, so Quebec stays switched off until these are done.

1. Open https://www.revenuquebec.ca/en/online-services/forms-and-publications/current-details/tp-1015.f-v/ and download the 2027 guide TP-1015.F-V, plus the 2026 edition if it is offered.
2. From the same site, download the TP-1 income tax return with its guide and work charts for 2025.
3. Put the PDFs in a new folder, `docs/owner-files/revenu-quebec/`.

Once the Quebec calculation is built, exact WebRAS inputs will be added here.

## 2. Ontario annual return (optional second opinion)

The engine was checked against hand calculations on the 2025 forms. A second check in certified tax software would help. Use invented names and no real SIN, and do not file.

| Case (2025, Ontario) | Federal tax (42000) | Ontario tax (42800) | Other |
|---|---|---|---|
| Single, born 1988, salary $60,000 | $5,641.47 | $3,035.32 | |
| Couple, one salary of $90,000, children born 2018 and 2022 | $9,253.77 | $5,304.22 | |
| Single parent, salary $40,000, child born 2020, child care $6,000 | $0.00 | $300.00 | Canada workers benefit $2,363.60 |
| Self-employed, born 1980, profit $80,000 | $9,023.50 | $4,593.62 | CPP payable $8,764.20 |

## Mortgage calculator (Phase 8)

Please enter these ten cases in the Financial Consumer Agency of Canada's Mortgage Calculator. The payment should match within $1. Our figures come from `packages/budget/src/loans.ts`, which matches the standard formula to the cent in tests. All cases are fixed-rate, compounded twice a year.

| Amount ($) | Rate | Years | Frequency | Our payment ($) |
|---|---|---|---|---|
| 300,000 | 5.00% | 25 | monthly | 1744.81 |
| 450,000 | 4.79% | 30 | monthly | 2345.48 |
| 250,000 | 6.15% | 20 | monthly | 1801.57 |
| 600,000 | 3.94% | 25 | biweekly | 1446.41 |
| 600,000 | 3.94% | 25 | accelerated-biweekly | 1568.32 |
| 350,000 | 5.25% | 25 | weekly | 480.52 |
| 350,000 | 5.25% | 25 | accelerated-weekly | 521.43 |
| 800,000 | 4.59% | 30 | semi-monthly | 2035.93 |
| 150,000 | 6.99% | 10 | monthly | 1733.16 |
| 500,000 | 2.34% | 25 | monthly | 2200.19 |

## Federal programs on pages that did not open (Phase 3)

These sites did not answer automated requests on 2026-12-30, or the program has another gap named below. The programs are not in the catalogue yet. Please open each page in your browser and save it as a PDF in `docs/owner-files/federal/`. The programs can then be recorded from your copies.

| Program | Why it is waiting | Page |
|---|---|---|
| Advance Payments Program | agriculture.canada.ca did not answer. For farm and fishing businesses. | https://agriculture.canada.ca/en/programs/advance-payments |
| AgriInsurance | agriculture.canada.ca did not answer. For farm and fishing businesses. | https://agriculture.canada.ca/en/programs/agriinsurance |
| AgriInvest | agriculture.canada.ca did not answer. For farm and fishing businesses. | https://agriculture.canada.ca/en/programs/agriinvest |
| AgriRecovery | agriculture.canada.ca did not answer. For farm and fishing businesses. | https://agriculture.canada.ca/en/programs/agrirecovery |
| AgriStability | agriculture.canada.ca did not answer. For farm and fishing businesses. | https://agriculture.canada.ca/en/programs/agristability |
| Canadian Agricultural Loans Act Program | agriculture.canada.ca did not answer. For farm and fishing businesses. | https://agriculture.canada.ca/en/programs/canadian-agricultural-loans-act |
| Dairy Direct Payment Program | agriculture.canada.ca did not answer. For farm and fishing businesses. | https://agriculture.canada.ca/en/programs/dairy-direct-payment |
| Farm Debt Mediation Service | agriculture.canada.ca did not answer. For farm and fishing businesses. | https://agriculture.canada.ca/en/programs/farm-debt-mediation-service |
| Connecting Families Initiative | ised-isde.canada.ca did not answer. | https://ised-isde.canada.ca/site/ised/en/programs-and-initiatives/connecting-families-initiative |
| Public Lending Right Program | No government page was found that names the program’s website, which the site rules require. | https://publiclendingright.ca/ |
| Inuit Post-Secondary Education Strategy | sac-isc.gc.ca and nutritionnorthcanada.gc.ca did not answer. | https://sac-isc.gc.ca/eng/1100100033679/1531406248822 |
| Metis Nation Post-Secondary Education Strategy | sac-isc.gc.ca and nutritionnorthcanada.gc.ca did not answer. | https://sac-isc.gc.ca/eng/1100100033679/1531406248822 |
| On-reserve Residential Rehabilitation Assistance Program (RRAP) | sac-isc.gc.ca and nutritionnorthcanada.gc.ca did not answer. | https://www.cmhc-schl.gc.ca/en/professionals/project-funding-and-mortgage-financing/funding-programs/indigenous/repair-and-renewal |
| Legal Studies for Indigenous People Program | sac-isc.gc.ca and nutritionnorthcanada.gc.ca did not answer. | https://www.justice.gc.ca/eng/fund-fina/acf-fca/lsap-aeda.html |
| Financial Assistance for Canadians Victimized Abroad | justice.gc.ca did not answer. | https://www.justice.gc.ca/eng/fund-fina/cj-jp/fund-fond/abroad-etranger.html |
| Financial assistance for victims to attend Parole Board of Canada hearings | justice.gc.ca did not answer. | https://www.justice.gc.ca/eng/fund-fina/cj-jp/fund-fond/attend-audience.html |
| Nutrition North Canada retail subsidy | sac-isc.gc.ca and nutritionnorthcanada.gc.ca did not answer. | https://www.nutritionnorthcanada.gc.ca/eng/1415385762263/1415385790537 |
| Harvesters Support Grant | sac-isc.gc.ca and nutritionnorthcanada.gc.ca did not answer. | https://www.nutritionnorthcanada.gc.ca/eng/1586274027728/1586274048849 |
| Pacific Salmon Commercial Licence Retirement Program | agriculture.canada.ca did not answer. For farm and fishing businesses. | https://www.pac.dfo-mpo.gc.ca/fm-gp/salmon-saumon/comm-licence-retirement-retrait-permis/overview-apercu-page01-eng.html |
| Memorial Grant Program for First Responders | publicsafety.gc.ca did not answer. | https://www.publicsafety.gc.ca/cnt/bt/mmrl-grnt-prgrm/index-en.aspx |
| Ministerial Loan Guarantees (on-reserve housing) | sac-isc.gc.ca and nutritionnorthcanada.gc.ca did not answer. | https://www.sac-isc.gc.ca/eng/1100100010759/1533297595541 |
| Treaty annuity payments | sac-isc.gc.ca and nutritionnorthcanada.gc.ca did not answer. | https://www.sac-isc.gc.ca/eng/1100100032294/1581869772685 |
| Post-Secondary Student Support Program | sac-isc.gc.ca and nutritionnorthcanada.gc.ca did not answer. | https://www.sac-isc.gc.ca/eng/1100100033682/1531933580211 |
| University and College Entrance Preparation Program (UCEPP) | sac-isc.gc.ca and nutritionnorthcanada.gc.ca did not answer. | https://www.sac-isc.gc.ca/eng/1100100033688/1531936422341 |
| Assisted Living Program | sac-isc.gc.ca and nutritionnorthcanada.gc.ca did not answer. | https://www.sac-isc.gc.ca/eng/1100100035250/1533317440443 |
| On-reserve Income Assistance Program | sac-isc.gc.ca and nutritionnorthcanada.gc.ca did not answer. | https://www.sac-isc.gc.ca/eng/1100100035256/1533307528663 |
| Inuit Child First Initiative | sac-isc.gc.ca and nutritionnorthcanada.gc.ca did not answer. | https://www.sac-isc.gc.ca/eng/1536348095773/1536348148664 |
| Jordan's Principle | sac-isc.gc.ca and nutritionnorthcanada.gc.ca did not answer. | https://www.sac-isc.gc.ca/eng/1568396042341/1568396159824 |
| Non-Insured Health Benefits for First Nations and Inuit | sac-isc.gc.ca and nutritionnorthcanada.gc.ca did not answer. | https://www.sac-isc.gc.ca/eng/1572537161086/1572537234517 |
| Mental health counselling benefits for First Nations and Inuit | sac-isc.gc.ca and nutritionnorthcanada.gc.ca did not answer. | https://www.sac-isc.gc.ca/eng/1576088923626/1576088963494 |
| Substance use treatment centres for First Nations and Inuit | sac-isc.gc.ca and nutritionnorthcanada.gc.ca did not answer. | https://www.sac-isc.gc.ca/eng/1576090254932/1576090371511 |
| Indian Residential Schools Resolution Health Support Program | sac-isc.gc.ca and nutritionnorthcanada.gc.ca did not answer. | https://www.sac-isc.gc.ca/eng/1581971225188/1581971250953 |
| First Nations and Inuit Home and Community Care | sac-isc.gc.ca and nutritionnorthcanada.gc.ca did not answer. | https://www.sac-isc.gc.ca/eng/1582550638699/1582550666787 |
| Federal Indian Day Schools health support services | sac-isc.gc.ca and nutritionnorthcanada.gc.ca did not answer. | https://www.sac-isc.gc.ca/eng/1594067962949/1594068284591 |
| First Nations Child and Family Services – post-majority support services | sac-isc.gc.ca and nutritionnorthcanada.gc.ca did not answer. | https://www.sac-isc.gc.ca/eng/1648577221890/1648577242550 |
| Grants for Payments of Past Losses to Individuals | sac-isc.gc.ca and nutritionnorthcanada.gc.ca did not answer. | https://www.sac-isc.gc.ca/eng/1698238788523/1698238823869 |
| Federal Indian Hospitals (Hardy) settlement | sac-isc.gc.ca and nutritionnorthcanada.gc.ca did not answer. | https://www.sac-isc.gc.ca/eng/1769112628171/1769112661887 |
| RCMP disability pension programs | The Veterans Affairs page now moves elsewhere. Partly covered by veterans-disability-pension. | https://www.veterans.gc.ca/en/royal-canadian-mounted-police-rcmp/disability-pension-programs-and-services |

## CRA files that automated readers are asked not to open

On 2026-12-30 we found that canada.ca's `robots.txt` asks automated readers to stay out of `/content/dam/cra-arc/formspubs/`, where CRA keeps form PDFs and payroll rate files. Earlier work had read the files below by script. That has stopped, and `npm run watch` now obeys these rules. Please open each file in your browser and compare it with our record.

| File | Used by |
|---|---|
| https://www.canada.ca/content/dam/cra-arc/formspubs/pbg/5000-d1/5000-d1-25e.pdf | programs/ca/political-contribution-credit.json |
| https://www.canada.ca/content/dam/cra-arc/formspubs/pbg/gst191/gst191-26e.pdf | programs/ca/gst-hst-new-housing-rebate.json |
| https://www.canada.ca/content/dam/cra-arc/formspubs/pbg/gst518/gst518-25e.pdf | programs/ca/adapted-vehicle-gst-hst-rebate.json |
| https://www.canada.ca/content/dam/cra-arc/formspubs/pbg/t1198/t1198-26e.pdf | programs/ca/retroactive-lump-sum-calculation.json |
| https://www.canada.ca/content/dam/cra-arc/formspubs/pbg/xe8/xe8-24e.pdf | programs/ca/gasoline-excise-tax-refund.json |
| https://www.canada.ca/content/dam/cra-arc/formspubs/pub/t4127-jan/cpp-qpp-addntl-01-26e.csv | tax/2026/ca.json |
| https://www.canada.ca/content/dam/cra-arc/formspubs/pub/t4127-jan/cpp-qpp-br-01-26e.csv | tax/2026/ca.json |
| https://www.canada.ca/content/dam/cra-arc/formspubs/pub/t4127-jan/cpp-qpp-scnd-addntl-01-26e.csv | tax/2026/ca.json |
| https://www.canada.ca/content/dam/cra-arc/formspubs/pub/t4127-jan/cpp-qpp-ttl-01-26e.csv | tax/2026/ca.json |
| https://www.canada.ca/content/dam/cra-arc/formspubs/pub/t4127-jan/ei-01-26e.csv | tax/2026/ca.json |
| https://www.canada.ca/content/dam/cra-arc/formspubs/pub/t4127-jan/qpip-01-26e.csv | tax/2026/ca.json |
| https://www.canada.ca/content/dam/cra-arc/formspubs/pub/t4127-jan/rtsncmtrshldcnstnt-01-26e.csv | tax/2026/ca.json, tax/2026/on.json |
| https://www.canada.ca/content/dam/cra-arc/formspubs/pub/t4127-jan/thrrtsmnts-01-26e.csv | tax/2026/ca.json |

## Quebec programs on sites that refuse automated access (Phase 3)

These sites answered 403 or did not answer on 2026-12-30. The programs are not in the catalogue unless another official site describes them fully. Please open each site in your browser and save the program pages as PDFs in `docs/owner-files/quebec/`.

| Site | Programs waiting |
|---|---|
| https://www.revenuquebec.ca/ | Solidarity credit, work premium and its supplement, senior support, home support for seniors, child care credit, caregiver credit, Shelter Allowance, and the TP-1 return |
| https://www.ramq.gouv.qc.ca/ | Health card, public prescription drug insurance, dental and eye care for children, devices, hearing and visual aids |
| https://www.rqap.gouv.qc.ca/ | Quebec Parental Insurance Plan |
| https://www.cnesst.gouv.qc.ca/ | Workplace injury benefits and the safe maternity program |
| https://www.habitation.gouv.qc.ca/ | Low-rental housing, Rent Supplement, RénoRégion, home adaptation |
| https://www.justice.gouv.qc.ca/ | Legal aid and family mediation |
| https://saaq.gouv.qc.ca/ | Vehicle adaptation, disabled parking permit, compensation after a road accident (sends a robot check) |
| https://transitionenergetique.gouv.qc.ca/ | Home energy renovation and electric vehicle rebates (no answer) |

## British Columbia (Phase 3)

Checked 2026-12-31.

| Page | Why it matters |
|---|---|
| https://www.bclaws.gov.bc.ca/civix/document/id/bills/billscurrent/2nd43rd:gov02-3 (Bill 2, Budget Measures Implementation Act, 2026) | The site asks robots not to read it. Please confirm the bill received royal assent: it sets the 5.60% lowest rate and the $690 tax reduction credit used in the B.C. records for 2026 |
| CRA's PDF forms BC428, BC479, Worksheet BC428 and Schedules BC(S2), BC(S11), BC(S12) | CRA asks robots not to open its form files. The worksheet holds the rate at which the B.C. age amount falls with income; the 2026 versions will also confirm the line numbers |
| https://www2.gov.bc.ca/gov/content/taxes/property-taxes/annual-property-tax/home-owner-grant | The 2027 grant threshold is not published yet (2026: $2,075,000). The pages for the disability and veterans supplements still show $1,045 for northern and rural areas; the records give $845 |
| The Province's PDF forms FIN 65, FIN 74, FIN 79, FIN 58, FIN 119, FIN 472, FIN 265 and FIN 272 | Form files are not opened. FIN 65 says which year's income the low income supplements use; the fuel tax bulletin gives the refund per litre |
| https://www2.gov.bc.ca/gov/content/taxes/property-taxes/annual-property-tax/property-tax-deferment-program/tax-deferment-interest-fees/current-previous-rates | The interest rate from January 1, 2027 is not posted (6.45% to December 31, 2026) |
| https://www2.gov.bc.ca/gov/content/family-social-supports/income-assistance/apply-for-assistance/reconsideration-and-appeals | The public page says 7 business days to appeal to the tribunal; the policy manual (effective May 13, 2024) says 20. Records tell the reader to act within 7. Please confirm which is current |
| The ministry's PDF fee schedules (dental, optical) and the Senior's Supplement rates by income | Form and schedule files are not opened, so the records give no dollar limit for glasses, emergency dental care or the supplement at each income |
| https://www2.gov.bc.ca/gov/content/transportation/passenger-travel/buses-taxis-limos/bus-pass/seniors | The page warns of 2027 changes for sponsored seniors and those with under 10 years in Canada, without details |

## Fix list of 2026-12-31

| Page | What to check |
|---|---|
| https://www.ontario.ca/page/low-income-workers-tax-credit | Ontario has not published the LIFT credit amounts for 2027. Until it does, the 2027 Ontario table leaves the credit out and the calculator says so |
| https://www.canada.ca/en/services/jobs/training/support-skilled-trades-apprentices/loan.html | The page confirms up to $4,000 for each period of technical training. It does not state the limit of five periods, which comes from the record's earlier sources |
| https://www.canada.ca/en/revenue-agency/services/tax/individuals/frequently-asked-questions-individuals/adjustment-personal-income-tax-benefit-amounts.html | Budget 2026 proposes to rename the benefit and raise the 2027 amounts. It is not law, so the site shows the indexed amounts |
