/** What matters at each age. Only program ids are kept here: names, amounts and age rules come from the checked records. */
export const STAGES = [
  { id: 'middle', tools: ['ready'], programs: ['registered-education-savings-plan', 'canada-learning-bond', 'ohip-plus', 'healthy-smiles-ontario'] },
  { id: 'high', tools: ['ready', 'glossary'], programs: ['basic-personal-amount', 'scholarship-exemption', 'canada-learning-bond', 'explore-language-bursary', 'summer-company', 'ohip-plus', 'healthy-smiles-ontario'] },
  { id: 'starting', tools: ['start', 'plans', 'pay'], programs: ['canada-student-grant-full-time', 'canada-student-loans', 'apprenticeship-training-grant', 'canada-apprentice-loan', 'tuition-tax-credit', 'moving-expense-deduction', 'canada-groceries-essentials-benefit', 'tax-free-savings-account', 'ontario-student-assistance-program', 'summer-company', 'ontario-sales-tax-credit', 'ontario-apprentice-tools-grant', 'ready-set-go-program'] },
  { id: 'building', tools: ['start', 'budget', 'plans'], programs: ['canada-child-benefit', 'canada-workers-benefit', 'child-care-expense-deduction', 'registered-education-savings-plan', 'first-home-savings-account', 'home-buyers-plan', 'repayment-assistance-plan', 'ontario-child-benefit', 'ontario-child-care-tax-credit', 'ontario-child-care-fee-subsidy', 'healthy-smiles-ontario', 'ontario-low-income-workers-tax-credit', 'ontario-first-time-homebuyer-land-transfer-tax-refund'] },
  { id: 'middleLife', tools: ['start', 'plans', 'bills'], programs: ['rrsp-deduction', 'canada-training-credit', 'canada-caregiver-credit', 'ei-family-caregiver-benefit-adults', 'disability-tax-credit', 'home-accessibility-tax-credit', 'cpp-child-rearing-provision', 'better-jobs-ontario', 'starter-company-plus', 'ontario-caregiver-amount'] },
  { id: 'near', tools: ['plans', 'taxes'], programs: ['cpp-retirement-pension', 'cpp-post-retirement-benefit', 'cpp-pension-sharing', 'allowance', 'allowance-for-the-survivor', 'canadian-dental-care-plan', 'pension-income-splitting'] },
  { id: 'retired', tools: ['start', 'benefits', 'taxes'], programs: ['old-age-security-pension', 'guaranteed-income-supplement', 'age-amount-credit', 'pension-income-credit', 'registered-retirement-income-fund', 'canadian-dental-care-plan', 'ontario-guaranteed-annual-income-system', 'ontario-drug-benefit', 'ontario-seniors-dental-care-program', 'long-term-care-rate-reduction', 'ontario-accessible-parking-permit', 'ontario-seniors-co-payment-program', 'ontario-senior-homeowners-property-tax-grant', 'ontario-energy-and-property-tax-credit', 'ontario-seniors-care-at-home-tax-credit', 'ontario-seniors-public-transit-tax-credit'] },
  { id: 'hard', tools: ['start', 'budget'], programs: ['ei-regular-benefits', 'ei-sickness-benefits', 'wsib-loss-of-earnings', 'wsib-health-care-benefits', 'canada-disability-benefit', 'cpp-disability-benefit', 'cpp-survivors-pension', 'cpp-death-benefit', 'wage-earner-protection-program', 'ontario-works', 'ontario-disability-support-program', 'trillium-drug-program', 'ontario-emergency-assistance', 'low-income-energy-assistance-program', 'ontario-electricity-support-program', 'better-jobs-ontario'] },
] as const;
export type StageId = (typeof STAGES)[number]['id'];
export type StageTool = (typeof STAGES)[number]['tools'][number];

/** "18 to 24: starting out" as its two parts: the ages, and what they are called. A name with no colon is all ages. */
export function stageName(name: string): [string, string] {
  const cut = /\s*:\s+/.exec(name);
  return cut ? [name.slice(0, cut.index), name.slice(cut.index + cut[0].length)] : [name, ''];
}
