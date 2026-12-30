import { describe, expect, it } from 'vitest';
import { type Frequency, type Transaction, addDays, categorize, findRecurring, flagSubscriptions, matchCharges, mergeTransactions, merchantKey, occurrences, parseBankFile, parseCents, swapSigns } from '../src/index.ts';

const TODAY = '2026-12-30';

describe('reading bank files', () => {
  it('reads amounts in English and French styles', () => {
    expect(['1,234.56', '-12.30', '(12.30)', '$5', '1 234,56', '12,5', '-$1,000', '.99', 'abc', ''].map(parseCents)).toEqual([123456, -1230, -1230, 500, 123456, 1250, -100000, 99, null, null]);
  });
  it('reads a file with one signed amount', () => {
    const r = parseBankFile('Date,Description,Amount\n2026-12-01,"NETFLIX.COM, TORONTO",-18.99\n2026-12-02,PAYROLL,2000.00\nbad,row,x\n');
    expect(r).toMatchObject({ ok: true, skipped: 1, transactions: [{ date: '2026-12-01', name: 'NETFLIX.COM, TORONTO', cents: -1899 }, { cents: 200000 }] });
  });
  it('reads debit and credit columns below account details, and day-first dates', () => {
    const r = parseBankFile('Compte;123\n\nDate;Libellé;Débit;Crédit\n13/12/2026;HYDRO;85,20;\n02/12/2026;DÉPÔT;;1 500,00\n');
    expect(r).toMatchObject({ ok: true, transactions: [{ date: '2026-12-13', cents: -8520 }, { date: '2026-12-02', cents: 150000 }] });
  });
  it('reads a file with no header', () => {
    const r = parseBankFile('12/01/2026,TIM HORTONS #12,4.50,,1000.00\n12/02/2026,PAY,,900.00,1900.00\n');
    expect(r).toMatchObject({ ok: true, transactions: [{ date: '2026-12-01', cents: -450 }, { cents: 90000 }] });
  });
  it('reads OFX', () => {
    const r = parseBankFile('OFXHEADER:100\n<OFX><STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20261205120000[-5:EST]<TRNAMT>-45.10<FITID>1<NAME>A &amp; W #55\n</STMTTRN></OFX>');
    expect(r).toMatchObject({ ok: true, transactions: [{ date: '2026-12-05', name: 'A & W #55', cents: -4510 }] });
  });
  it('refuses files it cannot read, or that are too large', () => {
    expect(parseBankFile('hello')).toMatchObject({ ok: false });
    expect(parseBankFile('')).toEqual({ ok: false, problem: 'empty' });
    expect(parseBankFile('x'.repeat(5_000_001))).toEqual({ ok: false, problem: 'too-large' });
  });
  it('keeps two equal purchases on one day, but not the same line from two files', () => {
    const file = parseBankFile('Date,Description,Amount\n2026-12-01,COFFEE,-3.00\n2026-12-01,COFFEE,-3.00\n');
    if (!file.ok) throw new Error('unreadable');
    expect(file.transactions).toHaveLength(2);
    expect(mergeTransactions(file.transactions, file.transactions)).toHaveLength(2);
  });
  it('suggests a category and remembers corrections', () => {
    expect(categorize('LOBLAWS 1024 TORONTO')).toBe('groceries');
    expect(categorize('UBER EATS')).toBe('eating-out');
    expect(categorize('ZZZ SHOP 12')).toBe('other');
    expect(categorize('ZZZ SHOP 99', { [merchantKey('ZZZ SHOP 12')]: 'children' })).toBe('children');
  });
});

/** Synthetic bank files with known answers: which companies are recurring, and which only look busy. */
describe('finding recurring charges', () => {
  let seed = 11;
  const random = (n: number): number => {
    seed = (seed * 48271) % 2147483647;
    return seed % n;
  };
  const REGULAR: [string, Frequency, number, 'fixed' | 'rises' | 'changes'][] = [
    ['NETFLIX.COM', 'monthly', 1899, 'rises'], ['SPOTIFY P0A1B2', 'monthly', 1227, 'fixed'], ['GOODLIFE FITNESS 55', 'biweekly', 3200, 'fixed'], ['ROGERS WIRELESS', 'monthly', 9500, 'changes'],
    ['TORONTO HYDRO', 'monthly', 11000, 'changes'], ['AMAZON PRIME CA', 'yearly', 9900, 'fixed'], ['INTACT INSURANCE', 'monthly', 14200, 'rises'], ['CLEANER JANE', 'weekly', 6000, 'fixed'], ['DROPBOX*XY12', 'yearly', 16788, 'rises'],
    ['ENBRIDGE GAS', 'monthly', 8800, 'changes'], ['PIANO LESSONS', 'weekly', 4500, 'fixed'], ['WATER FILTER CLUB', 'quarterly', 4999, 'fixed'],
  ];
  const BUSY = ['LOBLAWS', 'TIM HORTONS', 'PRESTO', 'SHOPPERS DRUG MART', 'LCBO', 'WINNERS', 'CANADIAN TIRE', 'INDIGO BOOKS', 'UBER TRIP', 'DOLLARAMA', 'PIZZA PIZZA', 'HOME DEPOT'];
  const file = (): { list: Transaction[]; truth: Map<string, Frequency> } => {
    const list: Omit<Transaction, 'id'>[] = [];
    const truth = new Map<string, Frequency>();
    const from = addDays(TODAY, -760);
    for (const [name, every, base, style] of REGULAR) {
      if (random(4) === 0) continue;
      truth.set(merchantKey(name), every);
      const dates = occurrences(addDays(from, random(28)), every, from, addDays(TODAY, -3));
      const riseAt = Math.floor(dates.length / 2);
      dates.forEach((date, i) => {
        const cents = style === 'rises' && i >= riseAt ? base + 200 : style === 'changes' ? base + random(Math.floor(base / 2)) - Math.floor(base / 4) : base;
        // Weekends and holidays move a charge by a day or two.
        const slip = every === 'weekly' ? 0 : random(3) - 1;
        list.push({ date: addDays(date, slip), name: `${name}${random(2) === 0 ? ` ${String(random(900) + 100)}` : ''}`, cents: -cents });
      });
    }
    for (const name of BUSY) for (let d = random(9); d < 760; d += 1 + random(17)) list.push({ date: addDays(from, d), name: `${name} #${String(random(999))}`, cents: -(300 + random(9000)) });
    for (let d = 0; d < 760; d += 14) list.push({ date: addDays(from, d), name: 'PAYROLL', cents: 210000 });
    return { list: list.map((t, i) => ({ ...t, id: String(i) })), truth };
  };
  it('finds at least 95% of them with at most 5% false matches', () => {
    let [expected, hit, wrong] = [0, 0, 0];
    const missed: string[] = [];
    for (let k = 0; k < 40; k += 1) {
      const { list, truth } = file();
      const found = findRecurring(list, TODAY);
      expected += truth.size;
      for (const [key, every] of truth) {
        if (found.some((f) => f.key === key && f.every === every)) hit += 1;
        else missed.push(`${key} ${every}`);
      }
      wrong += found.filter((f) => !truth.has(f.key)).length;
    }
    expect(expected).toBeGreaterThan(300);
    expect(hit / expected, missed.slice(0, 10).join(', ')).toBeGreaterThanOrEqual(0.95);
    expect(wrong / (hit + wrong)).toBeLessThanOrEqual(0.05);
  });
  it('notices a price rise and a charge that stopped', () => {
    const charge = (date: string, cents: number, name = 'NETFLIX'): Transaction => ({ id: `${name}${date}`, date, name, cents: -cents });
    const list = [charge('2026-09-05', 1699), charge('2026-10-05', 1699), charge('2026-11-05', 1899), charge('2026-12-05', 1899), ...['2026-01-05', '2026-02-05', '2026-03-05'].map((d) => charge(d, 999, 'CRAVE'))];
    expect(findRecurring(list, TODAY)).toEqual([expect.objectContaining({ name: 'NETFLIX', cents: 1899, raisedFrom: 1699, nextDate: '2027-01-05' })]);
  });
  it('flags duplicates, ending trials, unused and still-charging subscriptions', () => {
    const base = { category: 'subscriptions', cents: 1000, every: 'monthly' as const };
    const seen = findRecurring(['2026-10-05', '2026-11-05', '2026-12-05'].map((date) => ({ id: date, date, name: 'CRAVE', cents: -1000 })), TODAY);
    const flags = flagSubscriptions([
      { ...base, id: 'a', name: 'Netflix' }, { ...base, id: 'b', name: 'NETFLIX.COM', rarelyUsed: true }, { ...base, id: 'c', name: 'Crave', state: 'cancelled' }, { ...base, id: 'd', name: 'Disney', trialEnds: '2027-01-02' },
    ], seen, TODAY);
    expect([...flags]).toEqual([['a', ['duplicate']], ['b', ['duplicate', 'rarely-used']], ['c', ['still-charging']], ['d', ['trial-ending']]]);
  });
});

it('keeps two subscriptions from the same company apart', () => {
  const charges = ['08', '09', '10', '11', '12'].flatMap((m) => [
    { id: `y${m}`, date: `2026-${m}-03`, name: 'GOOGLE *YouTubePremium', cents: -1299 },
    { id: `g${m}`, date: `2026-${m}-19`, name: 'GOOGLE *Google One', cents: -279 },
  ]);
  expect(findRecurring(charges, '2026-12-30', {}).map((r) => [r.cents, r.every]).sort()).toEqual([[1299, 'monthly'], [279, 'monthly']]);
  expect(categorize('UBER *EATS', {})).toBe('eating-out');
  expect(categorize('UBER *TRIP', {})).toBe('transport');
});

describe('bills that share a company or have an unusual name', () => {
  const monthly = (name: string, cents: number, day: string) => ['08', '09', '10', '11', '12'].map((m): Transaction => ({ id: `${name}${m}`, date: `2026-${m}-${day}`, name, cents: -cents }));
  const bill = { category: 'phone-internet', every: 'monthly' as const };
  it('offers the second bill when only the first is saved', () => {
    const seen = findRecurring([...monthly('ROGERS WIRELESS', 8000, '03'), ...monthly('ROGERS WIRELESS', 4500, '19')], TODAY);
    expect(seen).toHaveLength(2);
    const matched = matchCharges([{ ...bill, id: 'a', name: 'Rogers Wireless', cents: 8000 }], seen);
    expect([...matched.values()].map((r) => r.cents)).toEqual([8000]);
    // Two bills from one company at different prices are not a mistake.
    expect(flagSubscriptions([{ ...bill, id: 'a', name: 'Rogers Wireless', cents: 8000 }, { ...bill, id: 'b', name: 'Rogers Wireless', cents: 4500 }], seen, TODAY).size).toBe(0);
  });
  it('keeps names made of digits and single letters apart', () => {
    expect(merchantKey('1Password')).toBe('1password');
    expect(merchantKey('A&W #1234')).toBe('a w');
    expect(merchantKey('POS PURCHASE')).toBe('');
    expect(flagSubscriptions([{ ...bill, id: 'a', name: '1Password', cents: 500 }, { ...bill, id: 'b', name: 'A&W', cents: 500 }], [], TODAY).size).toBe(0);
  });
  it('says a cancelled bill is still charging only after a later charge', () => {
    const seen = findRecurring(monthly('CRAVE', 1000, '05'), TODAY);
    const cancelled = (cancelledOn: string) => flagSubscriptions([{ ...bill, id: 'a', name: 'Crave', cents: 1000, state: 'cancelled', cancelledOn }], seen, TODAY).get('a');
    expect(cancelled('2026-12-20')).toBeUndefined();
    expect(cancelled('2026-11-20')).toEqual(['still-charging']);
  });
  it('can swap money in and out for card files', () => {
    const file = parseBankFile('Date,Description,Amount\n2026-12-01,SHOP,10.00\n2026-12-02,PAYMENT,-50.00');
    if (!file.ok) throw new Error(file.problem);
    expect(swapSigns(file.transactions).map((t) => t.cents)).toEqual([-1000, 5000]);
    expect(swapSigns(swapSigns(file.transactions))).toEqual(file.transactions);
  });
});
