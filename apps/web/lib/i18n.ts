export const LOCALES = ['en', 'fr'] as const;
export type Locale = (typeof LOCALES)[number];

export function isLocale(value: string): value is Locale {
  return (LOCALES as readonly string[]).includes(value);
}

const en = {
  skip: 'Skip to main content',
  description: 'Clear answers about pay, taxes, benefits and budgets in Canada.',
  title: 'Know what you keep, and what you may be missing',
  intro:
    'We are building one place to understand your pay, find benefits and credits, follow each claim until the money arrives, and plan your budget.',
  status: 'Early preview. There is nothing to sign up for yet, and this page does not collect information.',
  questionsTitle: 'Four answers for your household',
  questions: ['What do I keep?', 'What am I missing?', 'Where should it go?', 'How do I get ahead?'],
  independent: 'This is an independent service. It is not part of, or endorsed by, any government.',
};

// TODO(owner): a human translator must review the French before launch.
const fr: typeof en = {
  skip: 'Passer au contenu principal',
  description: 'Des réponses claires sur la paie, les impôts, les prestations et le budget au Canada.',
  title: 'Sachez ce qui vous reste et ce qui pourrait vous manquer',
  intro:
    'Nous créons un seul endroit pour comprendre votre paie, trouver des prestations et des crédits, suivre chaque demande jusqu’à la réception de l’argent et planifier votre budget.',
  status: 'Version préliminaire. Il n’y a pas encore d’inscription, et cette page ne recueille aucun renseignement.',
  questionsTitle: 'Quatre réponses pour votre ménage',
  questions: ['Combien me reste-t-il?', 'Qu’est-ce que je manque?', 'Où devrait aller mon argent?', 'Comment prendre de l’avance?'],
  independent: 'Ce service est indépendant. Il ne relève d’aucun gouvernement et n’est approuvé par aucun gouvernement.',
};

export const MESSAGES: Record<Locale, typeof en> = { en, fr };
