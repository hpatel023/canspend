import { addDays, isDate } from './dates.ts';

/** One line of a bank statement. Negative is money out. */
export interface Transaction {
  id: string;
  date: string;
  name: string;
  cents: number;
}
export type ImportResult = { ok: true; transactions: Transaction[]; skipped: number } | { ok: false; problem: 'empty' | 'too-large' | 'not-recognized' };

export const MAX_IMPORT_CHARACTERS = 5_000_000;
const MAX_ROWS = 20_000;

/** "1,234.56", "-12.30", "(12.30)", "$5", "1 234,56" as whole cents. Null when it is not an amount. */
export function parseCents(text: string): number | null {
  let t = text.trim().replaceAll(/[$\s\u00a0\u202f]/g, '').replace('−', '-');
  const negative = /^\(.*\)$/.test(t) || t.startsWith('-') || t.endsWith('-');
  t = t.replaceAll(/[()+-]/g, '');
  // A comma followed by one or two final digits is a French decimal comma.
  t = /,\d{1,2}$/.test(t) && !t.includes('.') ? t.replaceAll(/,(?=.*,)/g, '').replace(',', '.') : t.replaceAll(',', '');
  const match = /^(\d{0,11})(?:\.(\d{1,4}))?$/.exec(t);
  if (!match || t === '' || t === '.') return null;
  const cents = Number(match[1] === '' ? '0' : match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0').slice(0, 2));
  return negative && cents !== 0 ? -cents : cents;
}

type Order = 'ymd' | 'mdy' | 'dmy';
function parseDate(text: string, order: Order): string | null {
  const t = text.trim();
  const compact = /^(\d{4})(\d{2})(\d{2})/.exec(t);
  const parts = compact ? [compact[1], compact[2], compact[3]] : t.split(/[-/.\s]+/).slice(0, 3);
  if (parts.length < 3 || parts.some((p) => !p || !/^\d+$/.test(p))) return null;
  const [a = '', b = '', c = ''] = parts as string[];
  const real: Order = a.length === 4 ? 'ymd' : order;
  const [y, m, d] = real === 'ymd' ? [a, b, c] : real === 'mdy' ? [c, a, b] : [c, b, a];
  const date = `${y.length === 2 ? `20${y}` : y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  return isDate(date) ? date : null;
}

function readCsv(text: string): string[][] {
  const first = text.slice(0, 2000).split(/\r?\n/)[0] ?? '';
  const separator = [',', ';', '\t'].sort((a, b) => first.split(b).length - first.split(a).length)[0] ?? ',';
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length && rows.length < MAX_ROWS; i += 1) {
    const ch = text[i] ?? '';
    if (quoted) {
      if (ch !== '"') cell += ch;
      else if (text[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else quoted = false;
    } else if (ch === '"') quoted = true;
    else if (ch === separator) {
      row.push(cell);
      cell = '';
    } else if (ch === '\n') {
      rows.push([...row, cell]);
      row = [];
      cell = '';
    } else if (ch !== '\r') cell += ch;
  }
  if (cell !== '' || row.length > 0) rows.push([...row, cell]);
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

const HEAD = {
  date: /^(transaction |posted |posting )?date|^date/i,
  name: /desc|payee|merchant|name|details|memo|libell|bénéficiaire/i,
  amount: /^(amount|montant|cad\$?|cad amount|transaction amount)/i,
  out: /debit|débit|withdraw|retrait|money out|sortie/i,
  in: /credit|crédit|deposit|dépôt|money in|entrée/i,
};

const clean = (name: string): string => name.replaceAll(/\s+/g, ' ').trim().slice(0, 120);
/** The same line twice in one file is two purchases, so repeats get a number. */
function withIds(rows: Omit<Transaction, 'id'>[]): Transaction[] {
  const seen = new Map<string, number>();
  return rows.map((r) => {
    const key = `${r.date}|${String(r.cents)}|${r.name.toLowerCase()}`;
    const n = (seen.get(key) ?? 0) + 1;
    seen.set(key, n);
    return { ...r, id: `${key}|${String(n)}` };
  });
}

export function parseCsv(text: string): ImportResult {
  const rows = readCsv(text);
  if (rows.length === 0) return { ok: false, problem: 'empty' };
  // Some banks put account details above the header, and some have no header at all.
  const headAt = rows.slice(0, 15).findIndex((r) => r.some((c) => HEAD.date.test(c.trim())) && r.some((c) => HEAD.amount.test(c.trim()) || HEAD.out.test(c.trim())));
  const head = headAt < 0 ? [] : (rows[headAt] ?? []).map((c) => c.trim());
  const body = rows.slice(headAt + 1);
  const find = (re: RegExp, not = -1): number => head.findIndex((c, i) => i !== not && re.test(c));
  let [date, name, amount, out, into] = [find(HEAD.date), find(HEAD.name), find(HEAD.amount), find(HEAD.out), find(HEAD.in)];
  if (headAt < 0) {
    const sample = body.slice(0, 20);
    const columns = Math.max(...sample.map((r) => r.length));
    const share = (i: number, ok: (c: string) => boolean): number => sample.filter((r) => ok(r[i] ?? '')).length / sample.length;
    const all = Array.from({ length: columns }, (_, i) => i);
    date = all.find((i) => share(i, (c) => parseDate(c, 'mdy') !== null || parseDate(c, 'dmy') !== null) > 0.8) ?? -1;
    const amounts = all.filter((i) => i !== date && share(i, (c) => c.trim() === '' || parseCents(c) !== null) > 0.9 && share(i, (c) => parseCents(c) !== null) > 0);
    name = all.find((i) => i !== date && !amounts.includes(i) && share(i, (c) => /[a-z]/i.test(c)) > 0.5) ?? -1;
    if (amounts.length >= 2 && sample.every((r) => (r[amounts[0] ?? 0] ?? '').trim() === '' || (r[amounts[1] ?? 0] ?? '').trim() === '')) [out, into] = [amounts[0] ?? -1, amounts[1] ?? -1];
    else amount = amounts[0] ?? -1;
  }
  if (date < 0 || name < 0 || (amount < 0 && out < 0 && into < 0)) return { ok: false, problem: 'not-recognized' };
  // Any first number over 12 proves the day comes first.
  const dates = body.map((r) => r[date] ?? '');
  const order: Order = dates.some((d) => /^(1[3-9]|2\d|3[01])[-/. ]\d{1,2}[-/. ]/.test(d.trim())) ? 'dmy' : 'mdy';
  let skipped = 0;
  const found: Omit<Transaction, 'id'>[] = [];
  for (const r of body) {
    const when = parseDate(r[date] ?? '', order);
    const cell = (i: number): number | null => (i < 0 ? null : parseCents(r[i] ?? ''));
    const single = cell(amount);
    const spent = cell(out);
    const got = cell(into);
    const cents = single ?? (spent !== null && spent !== 0 ? -Math.abs(spent) : got === null ? null : Math.abs(got));
    if (when === null || cents === null || cents === 0) skipped += 1;
    else found.push({ date: when, name: clean(r[name] ?? ''), cents });
  }
  return found.length === 0 ? { ok: false, problem: 'not-recognized' } : { ok: true, transactions: withIds(found), skipped };
}

const ENTITIES: Record<string, string> = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&apos;': "'" };
export function parseOfx(text: string): ImportResult {
  const found: Omit<Transaction, 'id'>[] = [];
  let skipped = 0;
  for (const block of text.split(/<STMTTRN>/i).slice(1, MAX_ROWS)) {
    const tag = (name: string): string => {
      const raw = new RegExp(`<${name}>([^<\\r\\n]*)`, 'i').exec(block)?.[1] ?? '';
      return raw.replaceAll(/&(amp|lt|gt|quot|apos);/g, (e) => ENTITIES[e] ?? e).trim();
    };
    const date = parseDate(tag('DTPOSTED'), 'ymd');
    const cents = parseCents(tag('TRNAMT'));
    if (date === null || cents === null || cents === 0) skipped += 1;
    else found.push({ date, name: clean(tag('NAME') || tag('MEMO')), cents });
  }
  return found.length === 0 ? { ok: false, problem: 'not-recognized' } : { ok: true, transactions: withIds(found), skipped };
}

/** The same lines with money in and out swapped, for card files that show purchases as positive amounts. */
export const swapSigns = (transactions: readonly Transaction[]): Transaction[] => withIds(transactions.map(({ date, name, cents }) => ({ date, name, cents: -cents })));

/** Reads a bank file's text. Other sources, such as open banking, can produce the same transactions later. */
export function parseBankFile(text: string): ImportResult {
  if (text.length > MAX_IMPORT_CHARACTERS) return { ok: false, problem: 'too-large' };
  if (text.trim() === '') return { ok: false, problem: 'empty' };
  return /<OFX>|OFXHEADER/i.test(text.slice(0, 5000)) ? parseOfx(text) : parseCsv(text.replace(/^\uFEFF/, ''));
}

/** Merges a new import with what is saved, without repeating lines both files contain. */
export function mergeTransactions(saved: readonly Transaction[], added: readonly Transaction[]): Transaction[] {
  const ids = new Set(saved.map((t) => t.id));
  return [...saved, ...added.filter((t) => !ids.has(t.id))].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.id < b.id ? -1 : 1));
}

/** The company's name without store numbers, cities or payment-system prefixes, so visits can be compared. */
export function merchantKey(name: string): string {
  const plain = name
    .toLowerCase()
    .normalize('NFD')
    .replaceAll(/\p{M}/gu, '')
    .replaceAll(/\b(pos|visa debit|interac|purchase|achat|paiement|payment|preauthorized|pre-authorized|debit|recurring|bill|online|pap|misc)\b/g, ' ')
    .replaceAll(/^\s*(sq|tst|paypal|pp|sp)\s*\*/g, ' ')
    // These put the product after the star, such as "GOOGLE *YouTube". Elsewhere it is a reference number.
    .replace(/\b(google|uber|microsoft)\s*\*/, '$1 ')
    .replaceAll(/[*#].*$/g, ' ')
    .replaceAll(/\.(com|ca|net)\b/g, ' ');
  const key = plain
    .replaceAll(/\b\w*\d\w*\b/g, ' ')
    .replaceAll(/[^a-z ]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1)
    .slice(0, 3)
    .join(' ');
  if (key !== '') return key;
  // Names such as "1Password" and "A&W" lose every word above, so keep them as written.
  const whole = plain.replaceAll(/[^a-z0-9]+/g, ' ').trim();
  return /[a-z]/.test(whole) ? whole : '';
}

/** First match wins. Words are common Canadian merchants and statement terms; corrections by the user come first. */
const RULES: [string, RegExp][] = [
  ['groceries', /loblaw|no frills|metro|sobeys|freshco|food basics|superstore|walmart|costco|iga|maxi|provigo|safeway|save on foods|farm boy|grocery|epicerie|super c/],
  ['transport', /presto|ttc|stm|translink|oc transpo|via rail|uber(?! eats)|lyft|parking|stationnement|petro|esso|shell|ultramar|canadian tire gas|gas bar|go transit/],
  ['phone-internet', /rogers|bell|telus|fido|koodo|virgin|freedom mobile|videotron|shaw|cogeco|eastlink|sasktel|teksavvy|public mobile/],
  ['utilities', /hydro|enbridge|fortis|epcor|enmax|toronto water|energir|utilities|alectra/],
  ['subscriptions', /netflix|spotify|disney|crave|prime video|amazon prime|apple bill|google|youtube|audible|patreon|adobe|microsoft|dropbox|icloud|paramount/],
  ['fitness', /goodlife|fit4less|planet fitness|gym|yoga|anytime fitness|ymca|econofitness/],
  ['eating-out', /tim hortons|starbucks|mcdonald|subway|uber eats|skip the dishes|skipthedishes|doordash|restaurant|pizza|cafe|a w|harvey|wendy/],
  ['housing', /\brent\b|loyer|mortgage|hypotheque|condo fee|property tax/],
  ['insurance', /insurance|assurance|intact|desjardins ass|sun life|manulife|canada life|belair/],
  ['health', /pharma|shoppers|jean coutu|rexall|dental|clinic|optical|london drugs/],
  ['bank-fees', /service charge|monthly fee|overdraft|nsf|interest charge|frais/],
  ['children', /daycare|garderie|childcare|cpe |school/],
];
export function categorize(name: string, corrections: Readonly<Record<string, string>> = {}): string {
  const key = merchantKey(name);
  const known = key === '' ? undefined : corrections[key];
  if (known !== undefined) return known;
  const plain = name.toLowerCase().normalize('NFD').replaceAll(/\p{M}/gu, '').replaceAll(/[^a-z]+/g, ' ');
  return RULES.find(([, re]) => re.test(plain) || re.test(key))?.[0] ?? 'other';
}

/** Used by tests and forecasts to say what a file covers. */
export const lastDays = (transactions: readonly Transaction[], today: string, days: number): Transaction[] => {
  const from = addDays(today, -days);
  return transactions.filter((t) => t.date > from && t.date <= today);
};
