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
