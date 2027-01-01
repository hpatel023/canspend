import type { Program, Rule } from '@charles/data-schema';
import { type Condition, type HouseholdAssessment, type Period, QUESTIONS, WORKED_OUT, ceiling, goesByTaxYear } from '@charles/eligibility';
import { longDate, money } from './format.ts';
import type { Locale, Messages } from './i18n.ts';

const BY_INPUT = new Map(QUESTIONS.map((q) => [q.input, q]));

/** What a form says to the person answering it. It makes no sense in a list of conditions. */
const SKIP = / (You can skip this|Vous pouvez passer cette question)\./;
const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** The words for one input: the question it comes from, or the name of a worked-out fact. */
export const wordsFor = (input: string, locale: Locale): string => BY_INPUT.get(input)?.text[locale].replace(SKIP, '') ?? WORKED_OUT[input]?.[locale] ?? input;

export function valueText(input: string, value: boolean | number | string | { cents: number }, locale: Locale, t: Messages): string {
  if (typeof value === 'object') return money(value.cents, locale);
  if (typeof value === 'boolean') return value ? t.programs.yesText : t.programs.noText;
  if (typeof value === 'number') return String(value);
  const asked = input === 'partner.immigrationStatus' ? 'person.immigrationStatus' : input === 'person.eligibleDependantRelationship' ? 'person.relationshipToPersonSupported' : input;
  const choice = BY_INPUT.get(asked)?.choices?.find((c) => c.value === value);
  return choice?.label[locale] ?? (value in t.provinces ? t.provinces[value as keyof Messages['provinces']] : value);
}

/** One condition in words, such as "Family net income: under $58,523" or "Are you buying a home? Yes". `flip` is for conditions under "none of these". */
export function describe(c: Condition, locale: Locale, t: Messages): string {
  const label = wordsFor(c.input, locale);
  const values = c.is === 'in' ? new Intl.ListFormat(`${locale}-CA`, { type: 'disjunction' }).format(c.value.map((v) => valueText(c.input, v, locale, t))) : valueText(c.input, c.value, locale, t);
  // A worked-out fact is a full sentence, so a yes adds nothing: "You live in Canada".
  if (c.is === 'eq' && c.value === true && !BY_INPUT.has(c.input)) return label;
  const answer = c.is === 'eq' || c.is === 'in' ? values : `${t.ops[c.is]} ${values}`;
  return /[?.]$/.test(label) ? `${label} ${capital(answer)}` : `${label}${locale === 'fr' ? ' :' : ':'} ${answer}`;
}

export type Line = { text: string } | { group: 'all' | 'any' | 'not'; lines: Line[] };
/** A rule as nested lists for reading. Single-item groups are unwrapped. */
export function outline(rule: Rule, locale: Locale, t: Messages): Line {
  if ('discretionary' in rule) return { text: `${t.benefits.decides}${locale === 'fr' ? ' :' : ':'} ${rule.discretionary[locale]}` };
  if ('input' in rule) return { text: describe(rule, locale, t) };
  if ('not' in rule) {
    const inner = outline(rule.not, locale, t);
    return { group: 'not', lines: 'group' in inner && inner.group === 'any' ? inner.lines : [inner] };
  }
  const group = 'all' in rule ? 'all' : 'any';
  const lines = ('all' in rule ? rule.all : rule.any).map((r) => outline(r, locale, t)).flatMap((l) => ('group' in l && l.group === group ? l.lines : [l]));
  const [only] = lines;
  return lines.length === 1 && only ? only : { group, lines };
}

/** How many lists deep a rule goes. A flat list of conditions is 1. */
export const depth = (line: Line): number => ('text' in line ? 0 : 1 + Math.max(0, ...line.lines.map(depth)));
const leaves = (line: Line): string[] => ('text' in line ? [line.text] : line.lines.flatMap(leaves));

/**
 * A rule in one short list, for reading before the full rules: every main condition on one line.
 * A group of choices is one line that names the first few and says how many more there are.
 */
export function brief(line: Line, t: Messages, locale: Locale, most = 3): string[] {
  const colon = locale === 'fr' ? ' :' : ':';
  const one = (l: Line): string => {
    if ('text' in l) return l.text;
    // "None of these: Were you in prison? Yes" reads better as the question with the answer No.
    const [only] = l.lines;
    if (l.group === 'not' && l.lines.length === 1 && only && 'text' in only && only.text.endsWith(`? ${capital(t.programs.yesText)}`)) return `${only.text.slice(0, -t.programs.yesText.length)}${capital(t.programs.noText)}`;
    const parts = l.group === 'all' ? [l.lines.map(one).join(` ${t.programs.and} `)] : l.lines.flatMap((x) => ('text' in x ? [x.text] : x.group === 'all' ? [leaves(x).slice(0, 2).join(` ${t.programs.and} `) + (leaves(x).length > 2 ? '…' : '')] : leaves(x)));
    if (l.group === 'all') return parts[0] ?? '';
    const shown = parts.slice(0, most).join('; ');
    const rest = parts.length - most;
    return `${l.group === 'not' ? t.programs.not : t.programs.any}${colon} ${shown}${rest > 0 ? `; ${t.programs.more(rest)}` : ''}`;
  };
  return 'text' in line ? [line.text] : line.group === 'all' ? line.lines.map(one) : [one(line)];
}

/** What limits the amount: how long it lasts, what it covers, and how long it is known to apply. */
export function amountNotes(p: Program, locale: Locale, t: Messages): string[] {
  const duration = p.amount.kind === 'unknown' ? undefined : p.amount.duration?.[locale];
  // A tax credit that only lowers tax is not money in hand, so the page says so beside any "up to" figure.
  const offTax = p.type === 'non-refundable-credit' && p.amount.kind !== 'unknown' ? t.programs.offTax : undefined;
  const until = p.amountsUntil === undefined ? undefined : goesByTaxYear(p) ? t.programs.taxYear(p.amountsUntil.slice(0, 4)) : t.programs.until(longDate(p.amountsUntil, locale));
  return [duration, offTax, until].filter((n) => n !== undefined);
}

/** The amount on a program's public page, before anyone's answers are known. */
export function publicAmount(p: Program, locale: Locale, t: Messages): string {
  const a = p.amount;
  if (a.kind === 'unknown') return a.reason[locale];
  if (a.kind === 'formula') {
    // A formula that is one fixed amount is that amount. Otherwise the most it can come to, from the published maximum or from the formula's own figures.
    if ('cents' in a.formula) return capital(`${money(a.formula.cents, locale)} ${t.period[a.period]}`);
    const most = a.highestCents ?? ceiling(a.formula);
    if (most === null || most === 0) return t.programs.depends;
    return capital(`${t.programs.upTo(money(most, locale))} ${t.period[a.period]}${a.each ? ` ${a.each[locale]}` : ''}`);
  }
  const text = a.minCents === a.maxCents ? money(a.maxCents, locale) : a.minCents === 0 ? t.programs.upTo(money(a.maxCents, locale)) : `${t.programs.between} ${money(a.minCents, locale)} ${t.plans.future.and} ${money(a.maxCents, locale)}`;
  return capital(`${text} ${t.period[a.period]}`);
}

/** What one program is worth to this household, in words. */
export function amountText(a: HouseholdAssessment, locale: Locale, t: Messages): string {
  const v = a.value;
  const per = (p: Period): string => (p === 'once' ? t.benefits.value.once : t.period[p]);
  if (v.kind === 'exact') return `${money(v.cents, locale)} ${per(v.period)}`;
  if (v.kind === 'range') return `${v.minCents === 0 ? t.overview.upTo : `${money(v.minCents, locale)} –`} ${money(v.maxCents, locale)} ${per(v.period)}`;
  return v.missing.length > 0 ? t.benefits.value.unknownAsk : t.benefits.value.none;
}
