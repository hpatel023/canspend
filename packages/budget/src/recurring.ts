import { addDays, addMonths, daysBetween } from './dates.ts';
import { type Transaction, categorize, merchantKey } from './imports.ts';
import type { Owner } from './budget.ts';
import { type Frequency, yearly } from './money.ts';

export interface Recurring {
  key: string;
  name: string;
  category: string;
  every: Frequency;
  /** The latest charge. */
  cents: number;
  lastDate: string;
  nextDate: string;
  times: number;
  /** The amount before the latest change, when the change was a lasting rise. */
  raisedFrom: number | null;
  /** Amounts differ from charge to charge, like a power bill. */
  varies: boolean;
}

const RHYTHMS: { every: Frequency; days: number; slack: number; least: number }[] = [
  { every: 'weekly', days: 7, slack: 1, least: 4 },
  { every: 'biweekly', days: 14, slack: 2, least: 4 },
  { every: 'monthly', days: 30.4, slack: 4, least: 3 },
  { every: 'quarterly', days: 91.3, slack: 8, least: 3 },
  { every: 'yearly', days: 365.25, slack: 10, least: 2 },
];
/** Bills whose amount changes every month. Other companies must charge a steady amount to count. */
const METERED = new Set(['utilities', 'phone-internet', 'insurance', 'housing']);
/** Places people simply visit often. A regular visit is not a subscription. */
const VISITS = new Set(['groceries', 'eating-out', 'transport', 'health']);

const middle = (values: readonly number[]): number => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0;
export const nextCharge = (last: string, every: Frequency): string =>
  every === 'weekly' ? addDays(last, 7) : every === 'biweekly' ? addDays(last, 14) : every === 'semi-monthly' ? addDays(last, 15) : addMonths(last, every === 'monthly' ? 1 : every === 'quarterly' ? 3 : 12);

/** Same price, or two prices in a row at most: one increase is normal, a new amount each time is shopping. */
function steps(amounts: readonly number[]): number {
  return amounts.slice(1).filter((a, i) => a !== amounts[i]).length;
}

function rhythm(list: readonly Transaction[]): (typeof RHYTHMS)[number] | undefined {
  const gaps = list.slice(1).map((t, i) => daysBetween(list[i]?.date ?? t.date, t.date));
  const typical = middle(gaps);
  return RHYTHMS.find(({ days, slack, least }) => {
    if (list.length < least || Math.abs(typical - days) > slack) return false;
    // One missed or late charge is allowed in a longer run.
    const odd = gaps.filter((g) => Math.abs(g - days) > slack).length;
    return odd <= Math.floor(gaps.length / 6);
  });
}

/** One company can bill two things, so split its charges by similar amount when they do not fit one rhythm together. */
function byAmount(list: readonly Transaction[]): Transaction[][] {
  const groups: Transaction[][] = [];
  for (const t of list) {
    const group = groups.find((g) => Math.abs((g.at(-1)?.cents ?? 0) - t.cents) * 100 <= Math.abs(t.cents) * 15);
    if (group) group.push(t);
    else groups.push([t]);
  }
  return groups;
}

/** Two bills billed side by side can look like one that comes twice as often. A price rise does not overlap in time. */
const sideBySide = (parts: readonly Transaction[][]): boolean =>
  parts.length > 1 && parts.every((p, i) => rhythm(p) && parts.every((o, k) => k === i || ((p[0]?.date ?? '') < (o.at(-1)?.date ?? '') && (o[0]?.date ?? '') < (p.at(-1)?.date ?? ''))));

/** Charges that look regular. Nothing is added to a budget until the user confirms it. */
export function findRecurring(transactions: readonly Transaction[], today: string, corrections: Readonly<Record<string, string>> = {}): Recurring[] {
  const groups = new Map<string, Transaction[]>();
  for (const t of [...transactions].filter((x) => x.cents < 0).sort((a, b) => (a.date < b.date ? -1 : 1))) {
    const key = merchantKey(t.name);
    if (key !== '') groups.set(key, [...(groups.get(key) ?? []), t]);
  }
  const found: Recurring[] = [];
  for (const [key, all] of groups) {
    const category = categorize(all[0]?.name ?? '', corrections);
    const parts = byAmount(all);
    const together = !sideBySide(parts) && rhythm(all);
    const candidates = together ? [all] : parts;
    for (const list of candidates) {
      const beat = rhythm(list);
      const last = list.at(-1);
      if (!beat || !last) continue;
      const amounts = list.map((t) => -t.cents);
      const changes = steps(amounts);
      const steady = changes <= Math.max(1, Math.floor(amounts.length / 6));
      const typical = middle(amounts);
      const close = amounts.every((a) => Math.abs(a - typical) * 100 <= typical * 60);
      if (!steady && !(METERED.has(category) && close)) continue;
      if (VISITS.has(category) && changes > 0) continue;
      // Stopped: more than one and a half periods without a charge.
      if (daysBetween(last.date, today) > beat.days * 1.5 + beat.slack) continue;
      const latest = -last.cents;
      const before = [...amounts].reverse().find((a) => a !== latest);
      found.push({
        key: candidates.length > 1 ? `${key}|${String(latest)}` : key,
        name: last.name, category, every: beat.every, cents: latest, lastDate: last.date, nextDate: nextCharge(last.date, beat.every), times: list.length,
        raisedFrom: steady && before !== undefined && before < latest ? before : null,
        varies: !steady,
      });
    }
  }
  return found.sort((a, b) => b.cents - a.cents || (a.key < b.key ? -1 : 1));
}

export interface Subscription {
  id: string;
  name: string;
  category: string;
  cents: number;
  every: Frequency;
  nextDate?: string;
  trialEnds?: string;
  rarelyUsed?: boolean;
  state?: 'keep' | 'paused' | 'cancelling' | 'cancelled';
  /** Whose it is. Left out: not said. */
  owner?: Owner;
  /** How many people split the cost, counting the user. Left out: nobody else. */
  splitBy?: number;
  /** The day the user confirmed that it stopped. */
  cancelledOn?: string;
}
/** What the user pays for a bill in a year, after others pay their part. */
export const yourYear = (s: Subscription): number => Math.ceil(yearly(s.cents, s.every) / Math.max(1, s.splitBy ?? 1));

export type Flag = 'duplicate' | 'trial-ending' | 'rarely-used' | 'still-charging';

const sameCompany = (a: string, b: string): boolean => {
  const [x, y] = [merchantKey(a), merchantKey(b)];
  return x === '' || y === '' ? a.trim().toLowerCase() === b.trim().toLowerCase() : x === y;
};
/** How far apart two prices are, as a share of the larger one, in thousandths. */
const apart = (a: number, b: number): number => Math.round((Math.abs(a - b) * 1000) / Math.max(1, Math.abs(a), Math.abs(b)));

/** Pairs each saved bill with the charge in the bank file closest to its price. One company can have several of each. */
export function matchCharges(list: readonly Subscription[], seen: readonly Recurring[]): Map<string, Recurring> {
  const pairs = list.flatMap((s) => seen.filter((r) => sameCompany(s.name, r.name)).map((r) => ({ s, r, far: apart(s.cents, r.cents) })));
  const out = new Map<string, Recurring>();
  const used = new Set<Recurring>();
  // A price can rise, but half as much again is a different bill, unless the company has only one of each.
  const alone = ({ s, r }: (typeof pairs)[number]): boolean => pairs.filter((p) => p.s === s).length === 1 && pairs.filter((p) => p.r === r).length === 1;
  for (const p of pairs.sort((a, b) => a.far - b.far)) {
    if (out.has(p.s.id) || used.has(p.r) || (p.far > 330 && !(p.r.varies || alone(p)))) continue;
    out.set(p.s.id, p.r);
    used.add(p.r);
  }
  return out;
}

/** Reasons to look at a subscription. `seen` is what the bank file shows. */
export function flagSubscriptions(list: readonly Subscription[], seen: readonly Recurring[], today: string): Map<string, Flag[]> {
  const live = list.filter((s) => s.state !== 'cancelled' && s.state !== 'paused');
  const flags = new Map<string, Flag[]>();
  const charges = matchCharges(list, seen);
  for (const s of list) {
    const out: Flag[] = [];
    const charge = charges.get(s.id);
    if (live.includes(s) && live.some((o) => o !== s && o.every === s.every && sameCompany(o.name, s.name) && apart(o.cents, s.cents) <= 150)) out.push('duplicate');
    if (live.includes(s) && s.trialEnds !== undefined && s.trialEnds >= today && daysBetween(today, s.trialEnds) <= 7) out.push('trial-ending');
    if (live.includes(s) && s.rarelyUsed) out.push('rarely-used');
    if (s.state === 'cancelled' && charge && (s.cancelledOn === undefined || charge.lastDate > s.cancelledOn)) out.push('still-charging');
    if (out.length > 0) flags.set(s.id, out);
  }
  return flags;
}
