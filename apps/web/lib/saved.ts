import type { Adult, IncomeKind, Province } from '@charles/tax-engine';
import { type Frequency, type Goal, type Item, type Debt, type Rental, type Split, type Subscription, type Transaction, yearly } from '@charles/budget';
import type { Answers, Claim, Custody, Profile, Relationship, TopicId } from '@charles/eligibility';

/** One person's details as typed. Everything stays in this browser. */
export interface Person {
  name: string;
  birthDate: string;
  pays: { id: string; cents: number; every: Frequency; province: Province }[];
  selfEmploymentCents: number;
  others: { id: string; kind: IncomeKind; cents: number }[];
  /** A yearly amount for each. */
  retirementPlanCents: number;
  rrspCents: number;
  fhsaCents: number;
  /** Set when the income page was finished, even with no income. */
  incomeDone: boolean;
  /** Line 23600 of the notice of assessment, by tax year. */
  net: Record<string, number>;
  topics: Partial<Record<TopicId, boolean>>;
  answers: Answers;
  /** Agreed to answer about health, disability, immigration and prison. */
  sensitive: boolean;
  /** Older years with no return filed yet. */
  unfiled: string[];
}
export interface Kid {
  /** Keeps claims with this child when another is removed. */
  id: string;
  name: string;
  birthDate: string;
  custody: Custody;
  answers: Answers;
}
export type ClaimStatus = 'not-started' | 'gathering' | 'submitted' | 'waiting' | 'approved' | 'refused' | 'received';
export interface Tracked {
  status: ClaimStatus;
  /** Steps ticked off. */
  done: number[];
  submittedOn?: string;
  /** The day to check on it, chosen from the usual processing time. */
  remindOn?: string;
  receivedCents?: number;
}
export type LogKind = 'medical' | 'child-care' | 'donation' | 'moving' | 'tuition' | 'work' | 'business';
export interface LogEntry {
  id: string;
  kind: LogKind;
  date: string;
  cents: number;
  note: string;
}
export interface Thing {
  id: string;
  name: string;
  side: 'owned' | 'owed';
  cents: number;
  /** Hidden rows still count. */
  hidden?: boolean;
}
export interface Property extends Rental {
  id: string;
  name: string;
}
export interface SchoolChoice {
  id: string;
  name: string;
  /** Costs, grants and earnings are for one school year. */
  tuitionCents: number;
  housingCents: number;
  foodCents: number;
  booksCents: number;
  travelCents: number;
  grantsCents: number;
  earnedCents: number;
  years: number;
}
/** Money that arrives in one lump, such as student aid. */
export interface SchoolMoney {
  id: string;
  name: string;
  cents: number;
  date: string;
}
export const AWARD_KINDS = ['award', 'admission', 'aid', 'housing'] as const;
export const AWARD_STATUSES = ['to-do', 'sent', 'won', 'not-won'] as const;
/** An award, application or other school deadline to track. */
export interface Award {
  id: string;
  name: string;
  kind: (typeof AWARD_KINDS)[number];
  /** Empty: not known yet. */
  due: string;
  cents: number;
  status: (typeof AWARD_STATUSES)[number];
  /** Papers still to gather, in the student's own words. */
  papers: string;
  /** It asks for money to apply. */
  asksFee: boolean;
}
export type RoomPlan = 'tfsa' | 'rrsp' | 'fhsa' | 'resp';
/** Contribution room copied from an official statement, and what was added since. */
export interface Room {
  id: string;
  plan: RoomPlan;
  /** The adult whose plan it is, or the child for an RESP. */
  whose: string;
  roomCents: number;
  addedCents: number;
}

export interface Saved {
  version: 1;
  province: Province;
  relationship: Relationship;
  /** When this status began. Empty: not given. */
  relationshipSince: string;
  /** The partner agreed that their details are entered here. */
  partnerAgreed: boolean;
  people: Person[];
  kids: Kid[];
  answers: Answers;
  /** The first questions are finished. */
  ready: boolean;
  claims: Record<string, Claim>;
  tracked: Record<string, Tracked>;
  items: Item[];
  goals: Goal[];
  split: Split;
  transactions: Transaction[];
  corrections: Record<string, string>;
  subscriptions: Subscription[];
  debts: Debt[];
  things: Thing[];
  /** Net worth on days the user saved it, oldest first. */
  worth: { date: string; cents: number }[];
  properties: Property[];
  room: Room[];
  schools: SchoolChoice[];
  awards: Award[];
  schoolYear: { end: string; haveCents: number; billsCents: number; weekCents: number; money: SchoolMoney[] };
  /** Overview sections the user hid. */
  hiddenSections: string[];
  /** Papers ticked off as gathered. Only their names. */
  papers: string[];
  log: LogEntry[];
  bankCents: number;
  /** The day of the last monthly check-in. Empty: none yet. */
  checkedIn: string;
}

export const newPerson = (): Person => ({
  name: '', birthDate: '', pays: [], selfEmploymentCents: 0, others: [], retirementPlanCents: 0, rrspCents: 0, fhsaCents: 0, incomeDone: false, net: {}, topics: {}, answers: {}, sensitive: false, unfiled: [],
});
/** The name of the one item kept in the browser's storage. */
export const KEY = 'canspend';
/** Remembers only that the tour was seen or turned down. */
export const TOUR_KEY = 'canspend-tour';
export const EMPTY: Saved = {
  version: 1, province: 'on', relationship: 'single', relationshipSince: '', partnerAgreed: false, people: [newPerson()], kids: [], answers: {}, ready: false, claims: {}, tracked: {}, items: [], goals: [], split: { by: 'equal' },
  transactions: [], corrections: {}, subscriptions: [], debts: [], things: [], worth: [], properties: [], room: [], schools: [], awards: [], schoolYear: { end: '', haveCents: 0, billsCents: 0, weekCents: 0, money: [] }, hiddenSections: [], papers: [], log: [], bankCents: 0, checkedIn: '',
};

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Reads saved or imported text. Null when it is not ours; a part of the wrong shape falls back to empty. */
export function readSaved(text: string): Saved | null {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isObject(value) || value.version !== 1) return null;
  const out: Record<string, unknown> = { ...EMPTY };
  for (const [key, empty] of Object.entries(EMPTY)) {
    const got = value[key];
    const same = Array.isArray(empty) ? Array.isArray(got) : isObject(empty) ? isObject(got) : typeof got === typeof empty;
    if (same) out[key] = got;
  }
  const saved = out as unknown as Saved;
  const people = saved.people.filter(isObject).map((p) => ({ ...newPerson(), ...p }));
  const kids = saved.kids.filter(isObject).map((k, i) => ({ ...k, id: typeof k.id === 'string' ? k.id : String(i) }));
  return { ...saved, schoolYear: { ...EMPTY.schoolYear, ...saved.schoolYear }, kids, people: people.length === 0 ? [newPerson()] : people.slice(0, 2) };
}

/** What is owned, less what is owed. */
export const netWorth = (s: Saved): number => s.things.reduce((n, x) => n + (x.side === 'owned' ? x.cents : -x.cents), 0) - s.debts.reduce((n, d) => n + d.balanceCents, 0);
/** Keeps one figure for each day. */
export const recordWorth = (s: Saved, today: string): Saved => ({ ...s, worth: [...s.worth.filter((w) => w.date !== today), { date: today, cents: netWorth(s) }].sort((a, b) => (a.date < b.date ? -1 : 1)) });

/** Yearly income as the tax engine reads it. */
export function taxIncome(p: Person): Omit<Adult, 'birthDate' | 'disability' | 'infirm'> {
  const income: Partial<Record<IncomeKind, number>> = {};
  for (const o of p.others) income[o.kind] = (income[o.kind] ?? 0) + o.cents;
  return {
    jobs: p.pays.map((j, i) => ({ province: j.province, pay: yearly(j.cents, j.every), ...(i === 0 && p.retirementPlanCents > 0 ? { retirementPlan: p.retirementPlanCents } : {}) })),
    selfEmployment: p.selfEmploymentCents,
    income,
    deductions: { rrsp: p.rrspCents, fhsa: p.fhsaCents },
  };
}

export const isCouple = (s: Pick<Saved, 'relationship'>): boolean => s.relationship === 'couple';

export function toProfile(s: Saved): Profile | null {
  const people = s.people.slice(0, isCouple(s) ? 2 : 1).filter((p) => p.birthDate !== '');
  const [first, second] = people.map((p) => ({
    birthDate: p.birthDate,
    ...(p.incomeDone ? { income: taxIncome(p) } : {}),
    assessed: Object.fromEntries(Object.entries(p.net).map(([y, net]) => [y, { net }])),
    topics: p.topics,
    answers: p.answers,
  }));
  if (!first || (isCouple(s) && !second)) return null;
  return {
    province: s.province,
    relationship: s.relationship,
    adults: second ? [first, second] : [first],
    children: s.kids.filter((k) => k.birthDate !== '').map(({ id, birthDate, custody, answers }) => ({ id, birthDate, custody, answers })),
    answers: s.answers,
    claims: s.claims,
  };
}
