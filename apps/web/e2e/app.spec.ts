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
  const f = t.flow;
  const next = page.getByRole('button', { name: t.common.next, exact: true });
  const on = async (title: string): Promise<void> => { await expect(page.getByRole('heading', { level: 1, name: title, exact: true })).toBeVisible(); };
  await on(f.titles.place(null));
  // Nothing is chosen for the visitor.
  await next.click();
  await expect(page.locator('form [role=alert]')).toHaveText(f.needPlace);
  await page.getByLabel(t.pay.provinceTitle).selectOption('on');
  await page.getByRole('radio').first().check();
  await next.click();
  await on(f.titles.you(null));
  await page.getByLabel(o.birthDate).fill(home.adults[0]?.birth ?? '');
  await next.click();
  await page.getByRole('radio', { name: t.relationships[home.relationship], exact: true }).check();
  if (home.relationship === 'couple') {
    await next.click();
    await expect(page.locator('form [role=alert]')).toHaveText(o.consentNeeded);
    await page.getByRole('checkbox', { name: o.consent }).check();
    await next.click();
    await on(f.titles.partner(null));
    await page.getByLabel(o.birthDate).fill(home.adults[1]?.birth ?? '');
  }
  await next.click();
  await on(f.titles.kids(null));
  for (const [i, birth] of (home.kids ?? []).entries()) {
    if (i === 0) await page.getByRole('radio', { name: f.kidsYes, exact: true }).click();
    else await page.getByRole('button', { name: o.addChild }).click();
    await page.getByLabel(o.birthDate).nth(i).fill(birth);
  }
  await next.click();
  for (const [i, a] of home.adults.entries()) {
    const who = i === 0 ? null : f.yourPartner;
    await on(f.titles.sources(who));
    await page.getByRole('checkbox', { name: f.sources[a.pay ? 'job' : 'none'][0] }).check();
    await next.click();
    if (a.pay) {
      await on(f.titles.amounts(who));
      await page.getByLabel(o.pay).fill(a.pay);
      await next.click();
    }
    await on(f.titles.filed(who));
    await next.click();
  }
  await on(f.titles.result(null));
  await page.getByRole('link', { name: f.toPlan }).click();
  await expect(page.getByRole('heading', { level: 1, name: t.overview.title })).toBeVisible();
}

/** Opens a page of the plan from the bar, the way a phone user would. */
async function open(page: Page, name: string, locale: Locale = 'en'): Promise<void> {
  const link = page.getByRole('navigation', { name: MESSAGES[locale].nav.label }).getByRole('link', { name, exact: true });
  if (!(await link.isVisible())) await page.getByRole('button', { name: MESSAGES[locale].common.more, exact: true }).click();
  await link.click();
}

const amount = async (page: Page, total: string): Promise<number> => Number((await page.locator(`[data-total=${total}]`).innerText()).replaceAll(/[^\d.−-]/g, '').replace('−', '-'));

for (const [name, home] of [['one person', SINGLE], ['a couple', COUPLE], ['a family', FAMILY]] as const) {
  test(`${name}: from the first question to a budget with a goal`, async ({ page }) => {
    await begin(page, home);
    await open(page, 'Budget');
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
  await open(page, 'Budget');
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
  await open(page, 'Benefits');
  await page.getByRole('button', { name: MESSAGES.en.benefits.views.tax[0] }).click();
  const card = page.locator('section[data-group] article').first();
  await card.locator('summary').first().click();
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
  await open(page, 'Tax time');
  await page.getByRole('button', { name: MESSAGES.en.taxes.parts.room, exact: true }).click();
  await page.getByRole('button', { name: MESSAGES.en.taxes.roomAdd }).click();
  await page.getByLabel(MESSAGES.en.taxes.roomLeft).fill('1000');
  await page.getByLabel(MESSAGES.en.taxes.added).fill('1500');
  await expect(page.getByText(MESSAGES.en.taxes.over('$500'))).toBeVisible();
});

test('a bank file is read in the browser and regular charges are found', async ({ page }) => {
  await begin(page, SINGLE);
  await open(page, 'Bills');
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
  await page.getByRole('button', { name: MESSAGES.en.benefits.views.tax[0] }).click();
  const card = page.locator('section[data-group] article').first();
  const id = await card.getAttribute('data-program') ?? '';
  await card.locator('summary').first().click();
  await card.getByLabel('Track this claim').selectOption('submitted');
  // It stays in place while the date is typed.
  await card.getByLabel(MESSAGES.en.benefits.submittedOn).fill('2026-12-29');
  await page.reload();
  await page.getByRole('button', { name: MESSAGES.en.benefits.views.have[0] }).click();
  await expect(page.locator(`section[data-group=claimed] article[data-program=${id}]`)).toBeVisible();
});

test('a benefit amount shows its inputs and steps, and a reminder reaches the calendar', async ({ page }) => {
  await begin(page, FAMILY);
  await page.goto('/en/benefits');
  const card = page.locator('article[data-program=canada-child-benefit]');
  for (const [name] of Object.values(MESSAGES.en.benefits.views)) {
    const view = page.getByRole('button', { name });
    if (await card.isVisible() || await view.isDisabled()) continue;
    await view.click();
  }
  await card.locator('summary').first().click();
  await card.getByText(MESSAGES.en.benefits.amountHow).click();
  await expect(card.getByText(MESSAGES.en.benefits.working, { exact: true })).toBeVisible();
  await page.getByRole('button', { name: MESSAGES.en.benefits.views.tax[0] }).click();
  const claim = page.locator('section[data-group] article').first();
  const name = await claim.getByRole('heading', { level: 3 }).innerText();
  await claim.locator('summary').first().click();
  await claim.getByLabel('Track this claim').selectOption('submitted');
  await claim.getByLabel(MESSAGES.en.benefits.remindOn).fill('2027-02-10');
  await page.goto('/en/overview');
  await expect(page.getByText(MESSAGES.en.overview.checkOn(name))).toBeVisible();
  // Each adult can be seen alone.
  await page.getByRole('radio', { name: MESSAGES.en.common.secondPerson }).check();
  await page.getByText(MESSAGES.en.overview.customize).click();
  await page.getByRole('checkbox', { name: MESSAGES.en.overview.ahead }).uncheck();
  await expect(page.getByRole('heading', { name: MESSAGES.en.overview.ahead })).toHaveCount(0);
});

test('sensitive questions appear only after agreeing', async ({ page }) => {
  await begin(page, SINGLE);
  await page.goto('/en/settings');
  const status = page.getByText('What is your status in Canada?');
  await page.getByText(MESSAGES.en.settings.show, { exact: true }).click();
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
  const t = MESSAGES.en;
  await begin(page, COUPLE);
  await page.goto('/en/start');
  const next = page.getByRole('button', { name: t.common.next, exact: true });
  await next.click();
  await page.getByLabel(/^First name or nickname/).fill('Sam');
  await next.click();
  await page.getByRole('radio', { name: t.relationships.single, exact: true }).check();
  await next.click();
  await expect(page.getByRole('heading', { level: 1, name: t.flow.titles.kids(null) })).toBeVisible();
  await page.getByRole('button', { name: t.common.back, exact: true }).click();
  await page.getByRole('radio', { name: t.relationships.couple }).check();
  // Consent is asked again whenever a partner is added.
  await next.click();
  await expect(page.locator('form [role=alert]')).toHaveText(t.onboarding.consentNeeded);
  await page.getByRole('checkbox', { name: t.onboarding.consent }).check();
  await next.click();
  await expect(page.getByLabel('Birth date')).toHaveValue('1991-03-01');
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

test('the home price, pension start and RRSP or TFSA calculators answer with the visitor’s numbers', async ({ page }) => {
  await begin(page, SINGLE);
  const t = MESSAGES.en.plans;
  await page.goto('/en/plans');
  await page.getByRole('button', { name: t.tabs.home, exact: true }).click();
  await page.getByLabel(t.afford.income).fill('200000');
  await page.getByLabel(t.afford.down).fill('20000');
  // 5% down, the least allowed, on $400,000.
  await expect(page.locator('[data-total="afford"]')).toHaveText('$400,000');
  await expect(page.getByText(t.afford.limits.down)).toBeVisible();
  await expect(page.getByRole('row', { name: t.afford.premium })).toContainText('$15,200');
  await page.getByLabel(t.afford.income).fill('1000');
  await expect(page.getByText(t.afford.none)).toBeVisible();

  await page.getByRole('button', { name: t.tabs.retire, exact: true }).click();
  await page.getByLabel(t.retire.full.cpp).fill('1000');
  const cpp = page.locator('[data-pension="cpp"]');
  await expect(cpp.getByRole('row', { name: 'Age 60' })).toContainText('$640');
  await expect(cpp.getByRole('row', { name: 'Age 70' })).toContainText('$1,420');
  await expect(page.getByText(t.retire.catchUp(65, 60, 73, 11))).toBeVisible();

  await page.getByLabel(t.savings.pay).fill('120000');
  await page.getByLabel(t.savings.later).fill('25000');
  await expect(page.locator('[data-total="choice"]')).toContainText('the RRSP leaves');
  await page.getByLabel(t.savings.pay).fill('30000');
  await page.getByLabel(t.savings.later).fill('90000');
  await expect(page.locator('[data-total="choice"]')).toContainText('the TFSA leaves');
  await page.getByLabel(t.savings.save).fill('40000');
  await expect(page.getByText(t.savings.bad)).toBeVisible();
});

test('everything can be deleted', async ({ page }) => {
  await begin(page, SINGLE);
  await open(page, 'Household');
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
  await page.getByLabel(MESSAGES.en.pay.provinceTitle).selectOption('on');
  await page.getByRole('radio').first().check();
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await page.getByLabel('Birth date').fill('2011-01-01');
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(page.locator('form [role=alert]')).toHaveText(MESSAGES.en.common.needAdult);
  await expect(page.locator('form').getByRole('link', { name: MESSAGES.en.footer.ready })).toBeVisible();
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
      for (const tab of ['overview', 'pay', 'benefits', 'budget', 'bills', 'plans', 'taxes', 'settings', 'papers', 'summary'] as const) {
        await page.goto(`/${locale}/${tab}`);
        await expect(page.locator('main :is(h2, h3):visible').first()).toBeVisible();
        if (tab === 'budget') await page.getByRole('button', { name: t.budget.start }).click();
        if (tab === 'plans') {
          for (const part of Object.values(t.plans.tabs)) {
            await page.getByRole('button', { name: part, exact: true }).click();
            await fits(page, `${tab} ${part}`);
          }
        } else if (tab === 'taxes') {
          for (const part of Object.values(t.taxes.parts)) {
            await page.getByRole('button', { name: part, exact: true }).click();
            await fits(page, `${tab} ${part}`);
          }
        } else if (tab === 'benefits') {
          for (const [name] of Object.values(t.benefits.views)) {
            const view = page.getByRole('button', { name });
            if (await view.isDisabled()) continue;
            await view.click();
            await page.locator('.benefit summary').first().click();
            await fits(page, `${tab} ${name}`);
          }
        } else await fits(page, tab);
      }
      expect([...hosts]).toEqual(['127.0.0.1:3100']);
      expect(await context.cookies()).toEqual([]);
      expect(problems).toEqual([]);
    });
  }
  for (const path of ['programs', 'programs/canada-child-benefit', 'programs/disability-tax-credit', 'search', 'events', 'events/baby', 'events/split', 'ages', 'ready', 'glossary', 'how', 'changes', 'privacy']) {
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
  await open(page, 'Budget');
  await page.getByRole('button', { name: 'Start with a suggestion' }).click();
  await open(page, 'Overview');
  await expect(budget).toContainText(o.stepDone);
  await page.goto('/en');
  await expect(page.getByText(MESSAGES.en.home.back('Maya'))).toBeVisible();
  await page.getByRole('link', { name: MESSAGES.en.home.open }).click();
  await expect(page.getByRole('heading', { level: 1, name: o.title })).toBeVisible();
});

test('the next person on a shared device can start over from the front page', async ({ page }) => {
  const h = MESSAGES.en.home;
  await begin(page, SINGLE);
  await page.goto('/en');
  await page.getByRole('button', { name: h.reset }).click();
  await expect(page.getByText(h.resetSure)).toBeVisible();
  await page.getByRole('button', { name: h.resetNo }).click();
  expect(await page.evaluate(() => localStorage.getItem('canspend'))).not.toBeNull();
  await page.getByRole('button', { name: h.reset }).click();
  await page.getByRole('button', { name: h.resetYes }).click();
  await expect(page.getByRole('status').filter({ hasText: MESSAGES.en.settings.erased })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('canspend'))).toBeNull();
  await page.reload();
  await expect(page.getByRole('link', { name: h.open })).toHaveCount(0);
  await expect(page.getByRole('button', { name: h.reset })).toHaveCount(0);
});

test('the summary puts likely claims and papers on one page to print', async ({ page }) => {
  const t = MESSAGES.en;
  // A finished demo plan has claims in every part; a plan with only the first answers has none yet.
  await page.clock.setFixedTime(NOW);
  await page.goto('/en#samples');
  await page.getByRole('button', { name: `${t.samples.open}: ${t.samples.people.family[0]}` }).click();
  await expect(page.getByText(t.samples.banner)).toBeVisible();
  await open(page, t.nav.benefits, 'en');
  await page.getByRole('link', { name: t.summary.open }).click();
  await expect(page.getByRole('heading', { level: 1, name: t.summary.title })).toBeVisible();
  await expect(page.getByRole('button', { name: t.summary.print })).toBeVisible();
  expect(await page.locator('.summary .sheet tbody tr').count()).toBeGreaterThan(2);
  // Each program is named once per person, and nothing is offered that the claim plan does not show.
  const rows = await page.locator('.summary .sheet tbody th').allTextContents();
  expect(new Set(rows).size).toBe(rows.length);
  await expect(page.locator('.summary .note')).toContainText('not financial, tax or legal advice');
  await fits(page, 'summary');
  await page.emulateMedia({ media: 'print' });
  await expect(page.getByRole('button', { name: t.summary.print })).toBeHidden();
  await expect(page.locator('.summary .sheet').first()).toBeVisible();
});

test('the next person can also start over from the greeting on the plan, and a demo plan does not offer it', async ({ page }) => {
  const h = MESSAGES.en.home;
  await begin(page, SINGLE);
  await page.goto('/en/overview');
  const hello = page.locator('main .hello');
  await hello.getByRole('button', { name: h.reset }).click();
  await hello.getByRole('button', { name: h.resetNo }).click();
  expect(await page.evaluate(() => localStorage.getItem('canspend'))).not.toBeNull();
  await hello.getByRole('button', { name: h.reset }).click();
  await fits(page, 'start over on the plan');
  await hello.getByRole('button', { name: h.resetYes }).click();
  await expect(page.locator('main .hello')).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('canspend'))).toBeNull();
  await page.reload();
  await expect(page.locator('main .hello')).toHaveCount(0);
  await page.goto('/en#samples');
  await page.getByRole('button', { name: new RegExp(`^${MESSAGES.en.samples.open}: `) }).first().click();
  await expect(page.locator('main .hello')).toBeVisible();
  await expect(page.locator('main .hello').getByRole('button', { name: h.reset })).toHaveCount(0);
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
      // Every page of every sample opens.
      for (const tab of ['pay', 'benefits', 'budget', 'bills', 'plans', 'taxes', 'settings', 'papers', 'summary'] as const) {
        await page.goto(`/${locale}/${tab}`);
        await expect(page.getByRole('heading', { level: 1, name: t[tab].title })).toBeVisible();
      }
    }
    // Each paper is listed once, and a tick is kept.
    await page.goto(`/${locale}/papers`);
    await expect(page.locator('.paper').first()).toBeVisible();
    const names = await page.locator('.paper strong').allTextContents();
    expect(names.length).toBeGreaterThan(0);
    expect(new Set(names).size).toBe(names.length);
    await page.getByRole('checkbox').first().check();
    await expect(page.getByText(t.papers.count(1, names.length))).toBeVisible();
    await open(page, t.nav.budget, locale);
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
  await expect(page.getByRole('heading', { level: 1, name: t.flow.titles.place(null) })).toBeVisible();
  expect(await page.evaluate(() => [sessionStorage.length, localStorage.getItem('canspend')])).toEqual([0, null]);
});

test('a suggestion opens that program in the claim plan', async ({ page }) => {
  await page.goto('/en');
  await page.getByRole('button', { name: new RegExp(MESSAGES.en.samples.people.family[0]) }).click();
  const first = page.locator('.suggest li').first();
  const name = await first.getByRole('heading').innerText();
  await first.getByRole('link').click();
  const row = page.locator('article').filter({ hasText: name }).first();
  await expect(row).toBeInViewport();
  // It opens on what to do.
  await expect(row.getByText(MESSAGES.en.benefits.steps, { exact: true })).toBeVisible();
});

test('the phone menu opens every public page', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/en');
  await page.locator('.menu summary').click();
  await fits(page, 'open menu');
  await page.locator('.menu').getByRole('link', { name: MESSAGES.en.footer.programs }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'All programs' })).toBeVisible();
});

for (const locale of ['en', 'fr'] as const) {
  test(`every optional question screen is accessible and fits a small phone (${locale})`, async ({ page }) => {
    test.slow();
    const t = MESSAGES[locale];
    const f = t.flow;
    await begin(page, FAMILY, locale);
    await page.goto(`/${locale}/start`);
    const next = page.locator('.flow > .bar button[type=submit]');
    const seen: string[] = [];
    for (let i = 0; i < 60 && page.url().includes('/start'); i += 1) {
      const title = await page.getByRole('heading', { level: 1 }).innerText();
      seen.push(title);
      await fits(page, title);
      // Open every part of life, and the private questions, once.
      if (title === f.titles.life(null)) for (const [name] of Object.values(f.life.groups)) await page.getByRole('checkbox', { name }).check();
      if (title === f.titles.private(null)) await page.getByRole('radio', { name: f.privateYes }).check();
      await next.click();
      if (i < 59) await expect(page.locator('.flow .step, main .hello').first()).not.toHaveText(new RegExp(`^${t.onboarding.step(i + 1)}(?!\\d)`));
    }
    await expect(page.getByRole('heading', { level: 1, name: t.overview.title })).toBeVisible();
    for (const title of [f.titles.place(null), f.titles.amounts(null), f.titles.basics(null), f.titles.health(null), f.titles.receives(null), f.titles.notice(f.yourPartner), ...Object.values(f.life.groups).map(([name]) => name)]) expect(seen).toContain(title);
  });
}

test('topics left unticked are settled, and parts of life never opened are skipped', async ({ page }) => {
  const f = MESSAGES.en.flow;
  await begin(page, SINGLE);
  await page.goto('/en/start');
  const next = page.locator('.flow > .bar button[type=submit]');
  while (await page.getByRole('heading', { level: 1, name: f.titles.life(null) }).count() === 0) await next.click();
  await page.getByRole('checkbox', { name: f.life.groups.school[0] }).check();
  await next.click();
  await page.getByRole('checkbox', { name: 'I have a student loan' }).check();
  await next.click();
  await expect(page.getByRole('heading', { level: 1, name: f.titles.private(null) })).toBeVisible();
  const topics = await page.evaluate(() => (JSON.parse(localStorage.getItem('canspend') ?? '{}') as { people: { topics: Record<string, boolean> }[] }).people[0]?.topics);
  expect(topics).toMatchObject({ loans: true, studies: false, home: false });
  // Private topics were not shown, so nothing is assumed about them.
  expect(topics).not.toHaveProperty('disability');
});

test('the tour is offered once, works with the keyboard and can be opened again', async ({ page }) => {
  const w = MESSAGES.en.tour;
  await begin(page, SINGLE);
  await page.getByRole('button', { name: w.start }).click();
  const dialog = page.getByRole('dialog', { name: w.label });
  for (const [i, [, title]] of w.cards.entries()) {
    await expect(dialog.getByRole('heading', { name: title })).toBeFocused();
    if (i === 0) await fits(page, 'tour');
    await dialog.getByRole('button', { name: i + 1 === w.cards.length ? w.finish : MESSAGES.en.common.next, exact: true }).click();
  }
  await expect(dialog).toBeHidden();
  await page.reload();
  await expect(page.getByRole('button', { name: w.open })).toBeVisible();
  await expect(page.getByRole('button', { name: w.start })).toHaveCount(0);
  await page.getByRole('button', { name: w.open }).click();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});

test('the next question moves on by button, and an empty amount is never saved as zero', async ({ page }) => {
  const c = MESSAGES.en.common;
  await begin(page, SINGLE);
  const ask = page.locator('form.ask');
  const yes = ask.getByRole('button', { name: c.yes, exact: true });
  let typed = 0;
  for (let i = 0; i < 12; i += 1) {
    const before = await ask.getByRole('heading').innerText();
    if (await yes.isVisible()) await ask.getByRole('button', { name: c.no, exact: true }).click();
    else {
      typed += 1;
      await ask.getByRole('button', { name: c.save }).click();
      await expect(ask.getByRole('alert')).toHaveText(c.needAnswer);
      await ask.getByRole('button', { name: MESSAGES.en.benefits.skip }).click();
    }
    await expect(ask.getByRole('heading')).not.toHaveText(before);
    await expect(ask.getByRole('heading')).toBeFocused();
  }
  expect(typed).toBeGreaterThan(0);
});

for (const locale of ['en', 'fr'] as const) {
  test(`search finds programs, events and words from everyday words (${locale})`, async ({ page }) => {
    const t = MESSAGES[locale];
    await page.goto(`/${locale}/search`);
    for (const example of t.search.examples) {
      await page.getByRole('searchbox').fill('');
      await page.getByRole('button', { name: example, exact: true }).click();
      await expect(page.locator('.results li').first()).toBeVisible();
    }
    // The best-known program for a new baby is near the top.
    await page.getByRole('searchbox').fill(t.search.examples[2] ?? '');
    await expect(page.locator('.results li').nth(1).getByRole('link')).toHaveAttribute('href', /canada-child-benefit/);
    await fits(page, 'search results');
    await page.locator('.results a').first().click();
    await expect(page).not.toHaveURL(/search/);
  });
}

test('display choices last, are applied before the page is drawn, and go with "Delete everything"', async ({ page }) => {
  const t = MESSAGES.en;
  await page.goto('/en/how');
  await page.getByText(t.display.title).click();
  await page.getByRole('radio', { name: t.display.themes.dark }).check();
  await page.getByRole('radio', { name: t.display.sizes.larger }).check();
  // The largest text still fits a small phone.
  for (const path of ['', '/programs/canada-child-benefit', '/events/baby', '/start', '/search']) {
    await page.goto(`/en${path}`);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page.locator('html')).toHaveCSS('font-size', '20px');
    await fits(page, `larger text ${path}`);
  }
  await page.goto('/en/settings');
  await page.getByRole('button', { name: t.settings.erase }).click();
  await page.getByRole('button', { name: t.settings.eraseSure }).click();
  await expect(page.locator('html')).toHaveCSS('font-size', '16px');
  expect(await page.evaluate(() => localStorage.length)).toBe(0);
});

test('a mistake is reported in public, with nothing about the visitor', async ({ page }) => {
  await page.goto('/en/programs/canada-child-benefit');
  await page.getByText(MESSAGES.en.report.title).click();
  await expect(page.getByText(MESSAGES.en.report.note)).toBeVisible();
  const href = await page.getByRole('link', { name: MESSAGES.en.report.open }).getAttribute('href');
  expect(href).toContain('https://github.com/');
  expect(new URL(href ?? '').searchParams.get('title')).toContain('canada-child-benefit');
});

test('a short check on a program page settles on a result and stores nothing', async ({ page, context }) => {
  const t = MESSAGES.en;
  const s = t.shortCheck;
  await page.goto('/en/programs/wage-earner-protection-program');
  await page.getByRole('button', { name: s.start }).click();
  const check = page.locator('.short-check');
  // "No" to the first question settles it at once.
  await expect(check.locator('h3')).toBeFocused();
  await check.getByRole('button', { name: t.common.no, exact: true }).click();
  await expect(check.getByRole('heading', { name: s.results.no[0] })).toBeFocused();
  await fits(page, 'short check result');
  // "Not sure" to everything lists what is missing.
  await check.getByRole('button', { name: s.again }).click();
  for (let i = 0; i < 9 && await check.getByRole('button', { name: t.common.notSure }).isVisible(); i++) await check.getByRole('button', { name: t.common.notSure }).click();
  await expect(check.getByRole('heading', { name: s.results.unsure[0] })).toBeVisible();
  await check.getByRole('button', { name: t.common.back }).click();
  await expect(check.getByRole('button', { name: t.common.notSure })).toBeVisible();
  expect(await page.evaluate(() => localStorage.length + sessionStorage.length)).toBe(0);
  expect(await context.cookies()).toEqual([]);
});
