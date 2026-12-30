import type { Locale } from './i18n.ts';

/** Official help pages, opened and checked on 2026-12-30. Program links come from the program records. */
export const LINKS = {
  clinics: {
    en: 'https://www.canada.ca/en/revenue-agency/services/tax/individuals/community-volunteer-income-tax-program.html',
    fr: 'https://www.canada.ca/fr/agence-revenu/services/impot/particuliers/programme-communautaire-benevoles-matiere-impot.html',
  },
  software: {
    en: 'https://www.canada.ca/en/services/taxes/income-tax/personal-income-tax/how-file/tax-software/find-software.html',
    fr: 'https://www.canada.ca/fr/services/impots/impot-sur-le-revenu/impot-sur-le-revenu-des-particuliers/comment-produire/logiciel-impot/trouver-logiciel.html',
  },
  debt: {
    en: 'https://www.canada.ca/en/financial-consumer-agency/services/debt/debt-help.html',
    fr: 'https://www.canada.ca/fr/agence-consommation-matiere-financiere/services/dettes/aide-dettes.html',
  },
  attorney: {
    en: 'https://www.canada.ca/en/employment-social-development/corporate/seniors-forum-federal-provincial-territorial/power-attorney-financial.html',
    fr: 'https://www.canada.ca/fr/emploi-developpement-social/ministere/forum-federal-provincial-territorial-aines/procurations-comptes-conjoints.html',
  },
  cheques: {
    en: 'https://www.canada.ca/en/revenue-agency/services/uncashed-cheque.html',
    fr: 'https://www.canada.ca/fr/agence-revenu/services/cheque-nonencaisse.html',
  },
  balances: {
    en: 'https://www.canada.ca/en/financial-consumer-agency/services/banking/unclaimed-balances.html',
    fr: 'https://www.canada.ca/fr/agence-consommation-matiere-financiere/services/activites-bancaires/soldes-non-reclames.html',
  },
  educationSavings: {
    en: 'https://www.canada.ca/en/services/benefits/education/education-savings/estimating-amounts.html',
    fr: 'https://www.canada.ca/fr/services/prestations/education/epargne-etudes/estimation-montants.html',
  },
  studentAid: {
    en: 'https://www.canada.ca/en/services/benefits/education/student-aid.html',
    fr: 'https://www.canada.ca/fr/services/prestations/education/aide-etudiants.html',
  },
  repay: {
    en: 'https://www.canada.ca/en/services/benefits/education/student-aid/grants-loans/repay.html',
    fr: 'https://www.canada.ca/fr/services/prestations/education/aide-etudiants/bourses-prets/rembourser.html',
  },
  rental: {
    en: 'https://www.canada.ca/en/revenue-agency/services/forms-publications/publications/t4036/rental-income.html',
    fr: 'https://www.canada.ca/fr/agence-revenu/services/formulaires-publications/publications/t4036/revenus-location.html',
  },
  tax: {
    en: 'https://www.canada.ca/en/services/taxes/income-tax/personal-income-tax.html',
    fr: 'https://www.canada.ca/fr/services/impots/impot-sur-le-revenu/impot-sur-le-revenu-des-particuliers.html',
  },
} satisfies Record<string, Record<Locale, string>>;
