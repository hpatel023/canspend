import { describe, expect, it } from 'vitest';
import { type DataFile, validateData } from '../src/index.ts';

// Every program and number below is invented for testing. None of it is real tax data.
const TODAY = '2026-12-30';
const both = (text: string) => ({ en: text, fr: text });

const taxFile = {
  year: 2026,
  jurisdiction: 'ca',
  status: 'final',
  provisionalReason: null,
  sources: [{ id: 'made-up', url: 'https://www.canada.ca/made-up', checkedOn: '2026-12-01', supports: 'Invented rates' }],
  brackets: [
    { fromCents: 0, rate: '0.1', source: 'made-up' },
    { fromCents: 100_00, rate: '0.2', source: 'made-up' },
  ],
  credits: [{ id: 'basic', label: both('Basic'), value: { cents: 100 }, source: 'made-up' }],
  contributions: [],
  other: [],
};

const program = {
  id: 'made-up-benefit',
  name: both('Made-up benefit'),
  formerNames: [],
  jurisdiction: 'ca',
  agency: both('Agency'),
  type: 'benefit',
  status: 'active',
  effectiveFrom: '2026-01-01',
  effectiveTo: null,
  eligibility: { all: [{ input: 'person.age', is: 'gte', value: 99 }] },
  inputsNeeded: ['person.age'],
  assessedOn: 'person',
  claimant: both('The person'),
  definitions: [],
  amount: { kind: 'formula', period: 'month', formula: { cents: 100 } },
  incomeYearUsed: null,
  delivery: 'application',
  claim: {
    steps: [both('Apply')],
    applyUrl: 'https://www.canada.ca/made-up/apply',
    automaticTrigger: null,
    forms: [
      { number: 'X1', title: both('Form'), pageUrl: 'https://www.canada.ca/made-up/x1', completedBy: [{ who: 'applicant', part: both('All') }] },
    ],
    documents: [],
    submitTo: both('Online'),
    phone: null,
    processingTime: null,
    ifRefused: both('Ask for a review'),
    barriers: [],
  },
  deadline: null,
  lookback: null,
  excludes: [],
  reduces: [],
  unlocks: [],
  sources: [
    { url: 'https://www.canada.ca/made-up', checkedOn: '2026-12-01', supports: 'Invented', fields: ['status', 'eligibility', 'amount', 'claim'] },
  ],
  verifiedOn: '2026-12-02',
  reviewStatus: 'published',
};

const pages = (url = 'https://www.canada.ca/made-up') => [{ url: { en: url, fr: url }, checkedOn: '2026-12-01', title: { en: 'Invented', fr: 'Inventé' } }];
const start = { firstAge: 60, fullAge: 65, lastAge: 70, lessPerMonth: '0.01', morePerMonth: '0.01' };
const planning = {
  mortgage: {
    housingShare: '0.3', debtShare: '0.4', condoShare: '0.5', testAdd: '0.01', testFloor: '0.04', down: { firstRate: '0.1', firstLimitCents: 100, nextRate: '0.2', fullRate: '0.3' },
    insuredPriceBelowCents: 1000, insuredYears: 20, insuredYearsLonger: 25, premiums: [{ upTo: '0.9', rate: '0.01' }], premiumsLonger: [{ upTo: '0.9', rate: '0.02' }], sources: pages(),
  },
  pension: { cpp: start, oas: start, sources: pages() }, savings: { sources: pages() },
};

const file = (path: string, value: unknown): DataFile => ({ path, text: typeof value === 'string' ? value : JSON.stringify(value) });
const base = [
  file('official-hosts.json', { government: ['canada.ca'], named: [] }),
  file('excluded.json', []),
  file('discovery.json', []),
  file('merchants.json', []),
  file('dates.json', []),
  file('planning.json', planning),
];
const check = (...extra: DataFile[]) => validateData([...base, ...extra], TODAY);
const checkTax = (change: object, path = 'tax/2026/ca.json') => check(file(path, { ...taxFile, ...change }));
const checkProgram = (change: object, path = 'programs/ca/made-up-benefit.json') => check(file(path, { ...program, ...change }));

it('accepts complete files', () => {
  expect(check(file('tax/2026/ca.json', taxFile), file('programs/ca/made-up-benefit.json', program))).toEqual([]);
});

describe('sources', () => {
  it('rejects a tax file without a source', () => {
    expect(checkTax({ sources: [] }).join()).toContain('at least one official source');
    expect(checkTax({ sources: undefined }).join()).toContain('sources');
  });
  it('rejects a program without a source', () => {
    expect(checkProgram({ sources: [] }).join()).toContain('at least one official source');
    expect(checkProgram({ sources: undefined }).join()).toContain('sources');
  });
  it('rejects a number whose source does not exist', () => {
    expect(checkTax({ brackets: [{ fromCents: 0, rate: '0.1', source: 'nowhere' }] }).join()).toContain('no source has the id "nowhere"');
  });
  it('rejects a published program when no source supports its amount', () => {
    const sources = [{ ...program.sources[0], fields: ['status', 'eligibility', 'claim'] }];
    expect(checkProgram({ sources }).join()).toContain('no source supports "amount"');
  });
  it.each(['https://taxblog.example/x', 'https://notcanada.ca/x', 'https://canada.ca.evil.example/x', 'http://www.canada.ca/x'])(
    'rejects the unofficial or insecure address %s',
    (url) => {
      expect(checkProgram({ sources: [{ ...program.sources[0], url }] })).not.toEqual([]);
      expect(checkProgram({ claim: { ...program.claim, applyUrl: url } })).not.toEqual([]);
    },
  );
  it('rejects a missing, impossible or future check date', () => {
    for (const checkedOn of [undefined, '2026-02-30', '2026-12-31']) {
      expect(checkProgram({ sources: [{ ...program.sources[0], checkedOn }] })).not.toEqual([]);
    }
  });
});

describe('money and rates', () => {
  it.each([0.1, '15%', '1.5', '-0.1', '.1'])('rejects the rate %s', (rate) => {
    expect(checkTax({ brackets: [{ fromCents: 0, rate, source: 'made-up' }] })).not.toEqual([]);
  });
  it('accepts weekly amounts that say how long they last, and rejects other periods', () => {
    const amount = { kind: 'range', period: 'week', minCents: 0, maxCents: 100, duration: { en: 'Up to 15 weeks', fr: 'Jusqu’à 15 semaines' } };
    expect(checkProgram({ amount })).toEqual([]);
    expect(checkProgram({ amount: { ...amount, period: 'fortnight' } })).not.toEqual([]);
    expect(checkProgram({ amount: { ...amount, duration: { en: 'Up to 15 weeks' } } })).not.toEqual([]);
  });
  it('rejects part cents', () => {
    expect(checkProgram({ amount: { kind: 'formula', period: 'month', formula: { cents: 10.5 } } })).not.toEqual([]);
  });
  it('rejects brackets that skip 0 or are out of order', () => {
    const [first, second] = taxFile.brackets;
    expect(checkTax({ brackets: [second] }).join()).toContain('must start at 0');
    expect(checkTax({ brackets: [first, second, second] }).join()).toContain('increasing order');
  });
});

describe('programs', () => {
  it('requires a claim record for an active program', () => {
    expect(checkProgram({ claim: null }).join()).toContain('needs a full claim record');
  });
  it('rejects a PDF form link', () => {
    const forms = [{ ...program.claim.forms[0], pageUrl: 'https://www.canada.ca/x1.PDF' }];
    expect(checkProgram({ claim: { ...program.claim, forms } }).join()).toContain('not its PDF');
  });
  it('never publishes a proposed or unverified program', () => {
    expect(checkProgram({ status: 'proposed' }).join()).toContain('cannot be published');
    expect(checkProgram({ verifiedOn: null }).join()).toContain('date it was verified');
  });
  it('keeps the question list equal to the inputs the rules use', () => {
    expect(checkProgram({ inputsNeeded: [] }).join()).toContain('not listed');
    expect(checkProgram({ inputsNeeded: ['person.age', 'person.province'] }).join()).toContain('no rule uses it');
  });
  it('rejects unknown fields, broken references and misplaced files', () => {
    expect(checkProgram({ typo: 1 })).not.toEqual([]);
    expect(checkProgram({ unlocks: ['missing'] }).join()).toContain('no source supports "interactions"');
    const sources = [...program.sources, { ...program.sources[0], fields: ['interactions'] }];
    expect(checkProgram({ unlocks: ['missing'], sources }).join()).toContain('does not exist');
    expect(checkProgram({}, 'programs/on/made-up-benefit.json').join()).toContain('does not match the file path');
    expect(checkTax({}, 'tax/2025/ca.json').join()).toContain('does not match the file path');
    expect(checkTax({}, 'other/2026/ca.json').join()).toContain('recognized place');
  });
  it('rejects an active program outside its dates', () => {
    expect(checkProgram({ effectiveFrom: '2027-01-01' }).join()).toContain('has not started');
    expect(checkProgram({ effectiveTo: '2026-06-01' }).join()).toContain('has ended');
  });
});

it('reports broken JSON and missing lists', () => {
  expect(check(file('tax/2026/ca.json', '{')).join()).toContain('not valid JSON');
  expect(validateData([], TODAY)).toHaveLength(6);
});

it('checks the sources and order of the planning rules', () => {
  const swap = (change: object): string[] => validateData([...base.filter((f) => f.path !== 'planning.json'), file('planning.json', { ...planning, ...change })], TODAY);
  expect(swap({})).toEqual([]);
  expect(swap({ savings: { sources: pages('https://example.com/rules') } }).join()).toContain('is not on an official site');
  expect(swap({ savings: { sources: [] } })).toHaveLength(1);
  expect(swap({ pension: { ...planning.pension, cpp: { ...start, fullAge: 59 } } }).join()).toContain('ages must be in order');
  expect(swap({ mortgage: { ...planning.mortgage, premiums: [{ upTo: '0.9', rate: '0.01' }, { upTo: '0.8', rate: '0.01' }] } }).join()).toContain('premiums must go up');
});
