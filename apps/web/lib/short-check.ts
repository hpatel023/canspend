import { type Program, inputsUsed } from '@charles/data-schema';
import { type Question, QUESTIONS, type Words } from '@charles/eligibility';
import { MESSAGES } from './i18n.ts';

export interface Asked { input: string; kind: Question['kind']; text: Words; choices?: { value: string; label: Words }[] }

/** Facts the full plan works out from a household. Here they are asked outright. */
const DIRECT: readonly Asked[] = [
  { input: 'person.province', kind: 'choice', text: { en: 'Where do you live?', fr: 'Où habitez-vous?' }, choices: Object.entries(MESSAGES.en.provinces).map(([value, en]) => ({ value, label: { en, fr: MESSAGES.fr.provinces[value as keyof typeof MESSAGES.fr.provinces] } })) },
  { input: 'person.age', kind: 'number', text: { en: 'How old are you?', fr: 'Quel âge avez-vous?' } },
  { input: 'person.ageAtYearEnd', kind: 'number', text: { en: 'How old will you be on December 31 of this year?', fr: 'Quel âge aurez-vous le 31 décembre de cette année?' } },
  { input: 'child.age', kind: 'number', text: { en: 'How old is the child?', fr: 'Quel âge a l’enfant?' } },
  { input: 'person.isResidentForTax', kind: 'yesno', text: { en: 'Do you live in Canada and pay tax here?', fr: 'Habitez-vous au Canada et y payez-vous vos impôts?' } },
  { input: 'person.livesInCanada', kind: 'yesno', text: { en: 'Do you live in Canada?', fr: 'Habitez-vous au Canada?' } },
  { input: 'household.hasPartner', kind: 'yesno', text: { en: 'Do you have a spouse or common-law partner?', fr: 'Avez-vous un époux ou un conjoint de fait?' } },
];
/** More than this is no longer short: the full questions serve better. */
const MOST = 9;

/** The questions that settle a program's rules, or null when some need the whole household. */
export function shortCheck(program: Pick<Program, 'eligibility'>): Asked[] | null {
  const inputs = [...inputsUsed(program.eligibility)];
  const asked = inputs.map((input): Asked | undefined => {
    const direct = DIRECT.find((q) => q.input === input);
    if (direct) return direct;
    const q = QUESTIONS.find((x) => x.input === input);
    return q ? { input, kind: q.kind, text: q.text, ...(q.choices ? { choices: q.choices } : {}) } : undefined;
  });
  const known = asked.filter((q) => q !== undefined);
  return known.length > 0 && known.length === inputs.length && known.length <= MOST ? known : null;
}
