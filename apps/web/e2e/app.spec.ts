import { readFile } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { type Page, expect, test } from '@playwright/test';
import { type Locale, MESSAGES } from '../lib/i18n.ts';

const NOW = new Date('2026-12-30T12:00:00-05:00');

interface Someone {
  birth: string;
  pay?: string;
}
interface Home {
  relationship: 'single' | 'couple';
  adults: Someone[];
  kids?: string[];
}
const SINGLE: Home = { relationship: 'single', adults: [{ birth: '1994-05-10', pay: '1900' }] };
const COUPLE: Home = { relationship: 'couple', adults: [{ birth: '1990-02-01', pay: '2500' }, { birth: '1991-03-01', pay: '1200' }] };
const FAMILY: Home = { ...COUPLE, kids: ['2022-06-15', '2018-01-20'] };

/** Answers the first questions the way a person would. */
async function begin(page: Page, home: Home, locale: Locale = 'en'): Promise<void> {
  const t = MESSAGES[locale];
  const o = t.onboarding;
  await page.clock.setFixedTime(NOW);
  await page.goto(`/${locale}`);
  await page.getByRole('link', { name: t.start, exact: true }).click();
  const next = page.getByRole('button', { name: t.common.next, exact: true });
  await page.getByRole('radio', { name: t.relationships[home.relationship], exact: true }).check();
  if (home.relationship === 'couple') {
    await next.click();
    await expect(page.locator('form [role=alert]')).toHaveText(o.consentNeeded);
    await page.getByRole('checkbox', { name: o.consent }).check();
  }
  await next.click();
  for (const [i, a] of home.adults.entries()) await page.getByLabel(o.birthDate).nth(i).fill(a.birth);
  for (const [i, birth] of (home.kids ?? []).entries()) {
    await page.getByRole('button', { name: o.addChild }).click();
    await page.getByLabel(o.birthDate).nth(home.adults.length + i).fill(birth);
  }
  await next.click();
  for (const [i, a] of home.adults.entries()) {
    if (a.pay) {
      await page.getByRole('button', { name: o.addJob }).click();
      await page.getByLabel(o.pay).fill(a.pay);
    }
    await next.click();
    await page.getByRole('button', { name: i + 1 === home.adults.length ? o.finish : t.common.next, exact: true }).click();
  }
  await expect(page.getByRole('heading', { level: 1, name: t.overview.title })).toBeVisible();
}

const amount = async (page: Page, total: string): Promise<number> => Number((await page.locator(`[data-total=${total}]`).innerText()).replaceAll(/[^\d.−-]/g, '').replace('−', '-'));

for (const [name, home] of [['one person', SINGLE], ['a couple', COUPLE], ['a family', FAMILY]] as const) {
  test(`${name}: from the first question to a budget with a goal`, async ({ page }) => {
    await begin(page, home);
    await page.getByRole('link', { name: 'Budget', exact: true }).click();
    await page.getByLabel('Rent or mortgage each month').fill('1500');
    await page.getByRole('button', { name: 'Start with a suggestion' }).click();
    expect(await amount(page, 'income')).toBeGreaterThan(2000);
    await page.getByRole('button', { name: 'Add a goal' }).click();
    const goals = page.locator('[data-kind=goals]');
    await goals.getByLabel('Name', { exact: true }).fill('Trip');
    await goals.getByLabel('Target', { exact: true }).fill('1200');
    await goals.getByLabel(/^By when/).fill('2027-12-30');
    await goals.getByRole('button', { name: 'Done' }).click();
    await expect(goals.getByText('$100', { exact: true })).toBeVisible();
    const total = async (): Promise<void> => {
      const [i, e, g, l] = [await amount(page, 'income'), await amount(page, 'expense'), await amount(page, 'goals'), await amount(page, 'left')];
      expect(Math.round((i - Math.abs(e) - Math.abs(g)) * 100)).toBe(Math.round(l * 100));
    };
    await total();
    await page.reload();
    await expect(goals.getByText('Trip')).toBeVisible();
    await total();
  });
}

test('items can be added, renamed, hidden, deleted and brought back, and the totals follow', async ({ page }) => {
  await begin(page, SINGLE);
  await page.getByRole('link', { name: 'Budget', exact: true }).click();
  const out = page.locator('[data-kind=expense]');
  await out.getByRole('button', { name: 'Add spending' }).click();
  await out.getByLabel('Name', { exact: true }).fill('Gym');
  await out.getByLabel('Amount', { exact: true }).fill('50');
  expect(await amount(page, 'expense')).toBe(-50);
  await out.getByRole('button', { name: 'Delete' }).click();
  expect(await amount(page, 'expense')).toBe(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.locator('[data-total=expense]')).toContainText('$50');
  await out.getByRole('button', { name: 'Edit: Gym' }).click();
  // Undo keeps the row, so the editor may already be open.
  if (!(await out.getByRole('button', { name: 'Hide' }).isVisible())) await out.getByRole('button', { name: 'Edit: Gym' }).click();
  await out.getByRole('button', { name: 'Hide' }).click();
  await expect(out.getByText('Gym')).toHaveCount(0);
  await expect(page.getByText('Hidden items (1)')).toBeVisible();
});

test('a refused claim shows what to do next, and money received can go to a goal', async ({ page }) => {
  await begin(page, FAMILY);
  await page.getByRole('link', { name: 'Benefits', exact: true }).click();
  const card = page.locator('section[data-group] article').first();
  await card.getByText('Details and how to claim').click();
  await card.getByLabel('Track this claim').selectOption('refused');
  await expect(card.getByText('You can ask for a review.')).toBeVisible();
  await card.getByLabel('Track this claim').selectOption('received');
  await card.getByLabel('Amount received').fill('300');
  await expect(page.getByText('Received since you started')).toBeVisible();
});

test('dates can be saved to a calendar, without amounts', async ({ page }) => {
  await begin(page, SINGLE);
  await expect(page.getByText('March 1, 2027')).toBeVisible();
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: MESSAGES.en.overview.calendar }).click()]);
  const text = await readFile(await file.path(), 'utf8');
  expect(text).toContain('DTSTART;VALUE=DATE:20270301');
  expect(text).not.toContain('$');
});

test('contributing more than the room left gives a warning', async ({ page }) => {
  await begin(page, SINGLE);
  await page.getByRole('link', { name: 'Tax time', exact: true }).click();
  await page.getByRole('button', { name: MESSAGES.en.taxes.roomAdd }).click();
  await page.getByLabel(MESSAGES.en.taxes.roomLeft).fill('1000');
  await page.getByLabel(MESSAGES.en.taxes.added).fill('1500');
  await expect(page.getByText(MESSAGES.en.taxes.over('$500'))).toBeVisible();
});

test('a bank file is read in the browser and regular charges are found', async ({ page }) => {
  await begin(page, SINGLE);
  await page.getByRole('link', { name: 'Bills', exact: true }).click();
  const sent: string[] = [];
  page.on('request', (r) => { if (r.method() !== 'GET') sent.push(r.url()); });
  const rows = ['2026-08-15', '2026-09-15', '2026-10-15', '2026-11-15', '2026-12-15'].map((d) => `${d},STREAMFLIX,-16.99`);
  await page.locator('input[type=file]').first().setInputFiles({ name: 'bank.csv', mimeType: 'text/csv', buffer: Buffer.from(['Date,Description,Amount', ...rows].join('\n')) });
  await page.getByRole('button', { name: MESSAGES.en.bills.keep }).click();
  await expect(page.getByRole('heading', { name: MESSAGES.en.bills.regular })).toBeVisible();
  expect(sent).toEqual([]);
});

test('a submitted claim moves to its own list on the next visit', async ({ page }) => {
  await begin(page, FAMILY);
  await page.goto('/en/benefits');
  const card = page.locator('section[data-group] article').first();
  const id = await card.getAttribute('data-program') ?? '';
  await card.getByText('Details and how to claim').click();
  await card.getByLabel('Track this claim').selectOption('submitted');
  // It stays in place while the date is typed.
  await card.getByLabel(MESSAGES.en.benefits.submittedOn).fill('2026-12-29');
  await page.reload();
  await expect(page.locator(`section[data-group=claimed] article[data-program=${id}]`)).toBeVisible();
});

test('a benefit amount shows its inputs and steps, and a reminder reaches the calendar', async ({ page }) => {
  await begin(page, FAMILY);
  await page.goto('/en/benefits');
  const card = page.locator('article[data-program=canada-child-benefit]');
  if (!await card.isVisible()) await page.locator('details[data-group]').filter({ has: card }).locator('summary').first().click();
  await card.getByText('Details and how to claim').click();
  await expect(card.getByText(MESSAGES.en.benefits.working)).toBeVisible();
  const claim = page.locator('section[data-group] article').first();
  const name = await claim.getByRole('heading', { level: 3 }).innerText();
  await claim.getByText('Details and how to claim').click();
  await claim.getByLabel('Track this claim').selectOption('submitted');
  await claim.getByLabel(MESSAGES.en.benefits.remindOn).fill('2027-02-10');
  await page.goto('/en/overview');
  await expect(page.getByText(MESSAGES.en.overview.checkOn(name))).toBeVisible();
  // Each adult can be seen alone.
  await page.getByRole('radio', { name: MESSAGES.en.common.secondPerson }).check();
  await page.getByRole('button', { name: `Hide: ${MESSAGES.en.overview.ahead}` }).click();
  await expect(page.getByRole('heading', { name: MESSAGES.en.overview.ahead })).toHaveCount(0);
});

test('sensitive questions appear only after agreeing', async ({ page }) => {
  await begin(page, SINGLE);
  await page.goto('/en/settings');
  const status = page.getByText('What is your status in Canada?');
  await page.getByText('About you', { exact: true }).click();
  await expect(status).toHaveCount(0);
  await page.getByRole('checkbox', { name: MESSAGES.en.onboarding.sensitiveAgree('You') }).check();
  await expect(status).toBeVisible();
});

test('goals, rentals and net worth can be kept over time', async ({ page }) => {
  await begin(page, SINGLE);
  await page.goto('/en/plans');
  await page.getByRole('button', { name: MESSAGES.en.plans.tabs.home, exact: true }).click();
  await page.getByRole('button', { name: MESSAGES.en.plans.rental.add }).click();
  await page.getByLabel(MESSAGES.en.plans.rental.rent).fill('2000');
  await page.getByLabel(MESSAGES.en.plans.rental.interest).fill('9000');
  await page.getByLabel(MESSAGES.en.plans.rental.principal).fill('10000');
  await expect(page.getByRole('row', { name: MESSAGES.en.plans.rental.cash })).toContainText('$5,000');
  await expect(page.getByRole('row', { name: MESSAGES.en.plans.rental.taxable })).toContainText('$15,000');
  await page.getByRole('button', { name: MESSAGES.en.plans.tabs.worth, exact: true }).click();
  await page.getByRole('button', { name: MESSAGES.en.plans.worth.add, exact: true }).click();
  await page.getByLabel('Amount').fill('700');
  await page.getByRole('button', { name: MESSAGES.en.plans.history.save }).click();
  await expect(page.getByRole('row', { name: /December 30, 2026/ })).toContainText('$700');
});

test('the school planner warns before age 15 and before money runs out', async ({ page }) => {
  await begin(page, { ...SINGLE, kids: ['2013-04-02'] });
  await page.goto('/en/plans');
  const s = MESSAGES.en.school;
  await page.getByRole('button', { name: MESSAGES.en.plans.tabs.school, exact: true }).click();
  await expect(page.getByText(s.fifteen('December 31, 2028'))).toBeVisible();
  await page.getByLabel(s.end).fill('2027-04-30');
  await page.getByLabel(s.have).fill('2000');
  await page.getByLabel(s.week).fill('500');
  await expect(page.getByText(/money runs out in the week of/)).toBeVisible();
  await page.getByLabel(s.bills).fill('1500');
  await expect(page.getByText(/more than your money at one point/)).toBeVisible();
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
});

test('the tuition comparison shows what sending or keeping the credit saves', async ({ page }) => {
  await begin(page, SINGLE);
  await page.goto('/en/plans');
  await page.getByRole('button', { name: MESSAGES.en.plans.tabs.school, exact: true }).click();
  const x = MESSAGES.en.school.tuition;
  await page.getByLabel(x.fees).fill('7000');
  await page.getByLabel(x.supporter).fill('60000');
  await expect(page.getByRole('row', { name: x.saves })).toContainText('$700');
  await expect(page.getByRole('row', { name: x.keep })).toContainText('$980');
  await expect(page.getByText(x.choice)).toBeVisible();
});

test('an award deadline is tracked, warned about and shown on the overview', async ({ page }) => {
  await begin(page, SINGLE);
  await page.goto('/en/plans');
  await page.getByRole('button', { name: MESSAGES.en.plans.tabs.school, exact: true }).click();
  const a = MESSAGES.en.school.awards;
  await page.getByRole('button', { name: a.add, exact: true }).click();
  const card = page.locator('li.card').filter({ hasText: a.papers });
  await card.getByLabel(MESSAGES.en.common.name).fill('Town scholarship');
  const soon = new Date(Date.now() + 40 * 86_400_000).toISOString().slice(0, 10);
  await card.getByLabel(a.due).fill(soon);
  await expect(card.getByText(/days left, until/)).toBeVisible();
  await card.getByRole('checkbox', { name: a.fee }).check();
  await expect(card.getByText(a.feeWarning)).toBeVisible();
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
  await page.goto('/en/overview');
  await expect(page.locator('ul.rows li').filter({ hasText: 'Town scholarship' })).toHaveCount(1);
});

test('choosing single by mistake does not delete the partner', async ({ page }) => {
  await begin(page, COUPLE);
  await page.goto('/en/start');
  await page.getByRole('radio', { name: 'Single', exact: true }).check();
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await page.getByLabel(/^First name or nickname/).fill('Sam');
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.getByRole('radio', { name: MESSAGES.en.relationships.couple }).check();
  // Consent is asked again whenever a partner is added.
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(page.locator('form [role=alert]')).toHaveText(MESSAGES.en.onboarding.consentNeeded);
  await page.getByRole('checkbox', { name: MESSAGES.en.onboarding.consent }).check();
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(page.getByLabel('Birth date').nth(1)).toHaveValue('1991-03-01');
});

test('numbers that cannot work give advice instead of an error page', async ({ page }) => {
  await begin(page, SINGLE);
  await page.goto('/en/plans');
  await page.getByRole('button', { name: MESSAGES.en.plans.tabs.home, exact: true }).click();
  const rate = page.getByLabel(MESSAGES.en.plans.home.rate, { exact: true }).first();
  await rate.fill('abc');
  await expect(page.getByText(MESSAGES.en.common.badRate)).toBeVisible();
  await rate.fill('999');
  await expect(page.getByRole('heading', { name: MESSAGES.en.plans.title })).toBeVisible();
  await page.getByRole('button', { name: MESSAGES.en.plans.tabs.future, exact: true }).click();
  await page.getByLabel(MESSAGES.en.plans.future.years, { exact: true }).fill('0');
  await expect(page.getByText(MESSAGES.en.plans.future.bad)).toBeVisible();
});

test('everything can be deleted', async ({ page }) => {
  await begin(page, SINGLE);
  await page.getByRole('link', { name: 'Household', exact: true }).click();
  await page.getByRole('button', { name: MESSAGES.en.settings.erase }).click();
  await page.getByRole('button', { name: MESSAGES.en.settings.eraseSure }).click();
  await expect(page.getByText(MESSAGES.en.settings.erased)).toBeVisible();
  expect(await page.evaluate(() => window.localStorage.length)).toBe(0);
});

test('a damaged copy cannot lock someone out', async ({ page }) => {
  await begin(page, SINGLE);
  await page.evaluate(() => {
    const saved = JSON.parse(window.localStorage.getItem('canspend') ?? '{}') as Record<string, unknown>;
    window.localStorage.setItem('canspend', JSON.stringify({ ...saved, items: [null] }));
  });
  await page.goto('/en/budget');
  await expect(page.getByRole('heading', { name: MESSAGES.en.common.broken })).toBeVisible();
  await page.getByRole('button', { name: MESSAGES.en.settings.erase }).click();
  await expect(page.getByText(MESSAGES.en.common.needStart)).toBeVisible();
});

test('someone under 18 cannot open a household', async ({ page }) => {
  await page.clock.setFixedTime(NOW);
  await page.goto('/en/start');
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await page.getByLabel('Birth date').fill('2011-01-01');
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(page.locator('form [role=alert]')).toHaveText(MESSAGES.en.common.needAdult);
});

test('the teen pages save and send nothing', async ({ page, context }) => {
  await page.goto('/en/ready');
  const sent: string[] = [];
  page.on('request', (r) => { if (r.method() !== 'GET' || /[?&](?!_rsc)/.test(new URL(r.url()).search)) sent.push(r.url()); });
  await page.getByLabel(MESSAGES.en.ready.price).fill('100');
  await page.getByLabel(MESSAGES.en.ready.week).fill('30');
  await expect(page.getByText('You will have it in 4 weeks.')).toBeVisible();
  expect(sent).toEqual([]);
  expect(await page.evaluate(() => window.localStorage.length + window.sessionStorage.length)).toBe(0);
  expect(await context.cookies()).toEqual([]);
  await page.getByRole('button', { name: MESSAGES.en.ready.clear }).click();
  await expect(page.getByLabel(MESSAGES.en.ready.price)).toHaveValue('');
});

const fits = async (page: Page, where: string): Promise<void> => {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), where).toBeLessThanOrEqual(0);
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => `${where} ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')}`)).toEqual([]);
};

for (const locale of ['en', 'fr'] as const) {
  for (const colorScheme of ['light', 'dark'] as const) {
    test(`every household page is accessible, fits a small phone and stays on this site (${locale}, ${colorScheme})`, async ({ page, context }) => {
      test.slow();
      const hosts = new Set<string>();
      const problems: string[] = [];
      page.on('request', (r) => hosts.add(new URL(r.url()).host));
      page.on('pageerror', (e) => problems.push(e.message));
      page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()); });
      await page.emulateMedia({ colorScheme });
      await begin(page, FAMILY, locale);
      const t = MESSAGES[locale];
      for (const tab of ['overview', 'pay', 'benefits', 'budget', 'bills', 'plans', 'taxes', 'settings'] as const) {
        await page.goto(`/${locale}/${tab}`);
        await expect(page.locator('main h2, main h3').first()).toBeVisible();
        if (tab === 'budget') await page.getByRole('button', { name: t.budget.start }).click();
        if (tab === 'plans') {
          for (const part of Object.values(t.plans.tabs)) {
            await page.getByRole('button', { name: part, exact: true }).click();
            await fits(page, `${tab} ${part}`);
          }
        } else await fits(page, tab);
      }
      expect([...hosts]).toEqual(['127.0.0.1:3100']);
      expect(await context.cookies()).toEqual([]);
      expect(problems).toEqual([]);
    });
  }
  for (const path of ['programs', 'programs/canada-child-benefit', 'programs/disability-tax-credit', 'ages', 'ready', 'glossary', 'how', 'privacy']) {
    test(`the public page ${path} is accessible and fits a small phone (${locale})`, async ({ page }) => {
      await page.goto(`/${locale}/${path}`);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await fits(page, path);
    });
  }
}

test('the plan greets the person by name, says what it is based on, and ticks off steps', async ({ page }) => {
  const o = MESSAGES.en.overview;
  await begin(page, SINGLE);
  await expect(page.getByText(o.madeFor(['32'], 0, 'Ontario'))).toBeVisible();
  const budget = page.locator('.steps li').filter({ hasText: o.stepTexts.budget[0] });
  await expect(budget).toContainText(o.stepToDo);
  await expect(page.getByRole('heading', { name: MESSAGES.en.ages.stages.building[0] })).toBeVisible();
  await page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem('canspend') ?? '{}') as { people: { name: string }[] };
    if (saved.people[0]) saved.people[0].name = 'Maya';
    localStorage.setItem('canspend', JSON.stringify(saved));
  });
  await page.reload();
  await expect(page.getByText(/^Good (morning|afternoon|evening), Maya\.$/)).toBeVisible();
  await page.getByRole('link', { name: 'Budget', exact: true }).click();
  await page.getByRole('button', { name: 'Start with a suggestion' }).click();
  await page.getByRole('link', { name: 'Overview', exact: true }).click();
  await expect(budget).toContainText(o.stepDone);
  await page.goto('/en');
  await expect(page.getByText(MESSAGES.en.home.back('Maya'))).toBeVisible();
  await page.getByRole('link', { name: MESSAGES.en.home.open }).click();
  await expect(page.getByRole('heading', { level: 1, name: o.title })).toBeVisible();
});

for (const locale of ['en', 'fr'] as const) {
  test(`a sample household opens a full plan and never touches the visitor's own (${locale})`, async ({ page }) => {
    const t = MESSAGES[locale];
    await begin(page, SINGLE, locale);
    const own = await page.evaluate(() => localStorage.getItem('canspend'));
    for (const [name] of Object.values(t.samples.people)) {
      await page.goto(`/${locale}#samples`);
      await page.getByRole('button', { name: `${t.samples.open}: ${name}` }).click();
      await expect(page.getByText(t.samples.banner)).toBeVisible();
      await expect(page.locator('.suggest li')).toHaveCount(3);
      await fits(page, name);
    }
    await page.getByRole('link', { name: t.nav.budget, exact: true }).click();
    await expect(page.locator('.costs li')).toHaveCount(5);
    await fits(page, 'sample budget');
    await page.goto(`/${locale}/settings`);
    await expect(page.getByText(t.samples.banner)).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem('canspend'))).toBe(own);
    await page.getByRole('button', { name: t.samples.leave }).click();
    await page.goto(`/${locale}/overview`);
    await expect(page.getByRole('heading', { level: 1, name: t.overview.title })).toBeVisible();
    await expect(page.getByText(t.samples.banner)).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem('canspend'))).toBe(own);
  });
}

test('starting your own plan closes the sample', async ({ page }) => {
  const t = MESSAGES.en;
  await page.goto('/en');
  await page.getByRole('button', { name: new RegExp(t.samples.people.student[0]) }).click();
  await page.getByRole('link', { name: t.samples.own }).click();
  await expect(page.getByRole('radio', { name: t.relationships.single, exact: true })).toBeVisible();
  expect(await page.evaluate(() => [sessionStorage.length, localStorage.getItem('canspend')])).toEqual([0, null]);
});

test('a suggestion opens that program in the claim plan', async ({ page }) => {
  await page.goto('/en');
  await page.getByRole('button', { name: new RegExp(MESSAGES.en.samples.people.family[0]) }).click();
  const first = page.locator('.suggest li').first();
  const name = await first.getByRole('heading').innerText();
  await first.getByRole('link').click();
  await expect(page.locator('article:target, article').filter({ hasText: name }).first()).toBeInViewport();
});

test('the phone menu opens every public page', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/en');
  await page.locator('.menu summary').click();
  await fits(page, 'open menu');
  await page.locator('.menu').getByRole('link', { name: MESSAGES.en.footer.programs }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'All programs' })).toBeVisible();
});
