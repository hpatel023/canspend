import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { MESSAGES } from '../lib/i18n.ts';

for (const { path, lang, switchTo } of [
  { path: '/en', lang: 'en-CA', switchTo: 'Français' },
  { path: '/fr', lang: 'fr-CA', switchTo: 'English' },
]) {
  for (const colorScheme of ['light', 'dark'] as const) {
    test(`${path} is accessible and fits a small phone (${colorScheme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await page.goto(path);
      await expect(page.locator('html')).toHaveAttribute('lang', lang);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(0);
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations).toEqual([]);
    });
  }

  test(`${path} switches language, sets no cookies and contacts no other site`, async ({ page, context }) => {
    const hosts = new Set<string>();
    page.on('request', (request) => hosts.add(new URL(request.url()).host));
    await page.goto(path);
    await page.getByRole('link', { name: switchTo }).click();
    await expect(page.locator('html')).not.toHaveAttribute('lang', lang);
    expect(await context.cookies()).toEqual([]);
    expect([...hosts]).toEqual(['127.0.0.1:3100']);
  });
}

test('the top bar fits narrow phones with wide letters', async ({ page }) => {
  for (const width of [320, 360]) {
    await page.setViewportSize({ width, height: 740 });
    for (const locale of ['en', 'fr']) {
      await page.goto(`/${locale}`);
      await page.addStyleTag({ content: 'body, button { font-family: Verdana, "DejaVu Sans", sans-serif !important; }' });
      const over = await page.locator('header').evaluate((e) => e.scrollWidth - e.clientWidth);
      expect(over, `${locale} ${String(width)}`).toBeLessThanOrEqual(0);
    }
  }
});

for (const locale of ['en', 'fr'] as const) {
  test(`the menus on a computer open one at a time, close with Escape and lead to every page (${locale})`, async ({ page }) => {
    const t = MESSAGES[locale];
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`/${locale}`);
    const menus = page.locator('.site details');
    await expect(menus).toHaveCount(3);
    const find = page.locator('.site summary', { hasText: t.menu.groups.find });
    const plan = page.locator('.site summary', { hasText: t.menu.groups.plan });
    await find.click();
    await expect(page.locator('.site').getByRole('link', { name: t.footer.events })).toBeVisible();
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    // The page must not grow sideways when a menu is open.
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    await plan.click();
    await expect(page.locator('.site details[open]')).toHaveCount(1);
    await expect(page.locator('.site').getByRole('link', { name: t.nav.budget })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('.site details[open]')).toHaveCount(0);
    await expect(plan).toBeFocused();
    await find.click();
    await page.locator('.site').getByRole('link', { name: t.footer.events }).click();
    await expect(page.getByRole('heading', { level: 1, name: t.events.title })).toBeVisible();
    await expect(page.locator('.site details[open]')).toHaveCount(0);
    // The footer lists the same pages, in the same three groups.
    const foot = page.getByRole('contentinfo').getByRole('navigation', { name: t.menu.footer });
    await expect(foot.getByRole('heading', { level: 2 })).toHaveText(Object.values(t.menu.groups));
    await expect(foot.getByRole('link')).toHaveCount(16);
  });
}

test('a public page shows where it sits in the site, with a way back', async ({ page }) => {
  const m = MESSAGES.en.menu;
  await page.goto('/en/programs/canada-child-benefit');
  const trail = page.getByRole('navigation', { name: m.trail });
  await expect(trail.getByRole('listitem')).toHaveText([m.home, m.groups.find, MESSAGES.en.footer.programs]);
  await trail.getByRole('link', { name: MESSAGES.en.footer.programs }).click();
  await expect(page.getByRole('heading', { level: 1, name: MESSAGES.en.programs.title })).toBeVisible();
  await expect(trail.getByRole('listitem')).toHaveText([m.home, m.groups.find]);
  await trail.getByRole('link', { name: m.home }).click();
  await expect(page).toHaveURL(/\/en\/?$/);
});

test('the first page follows the browser language', async ({ request }) => {
  const visit = async (language: string) =>
    (await request.get('/', { headers: { 'accept-language': language }, maxRedirects: 0 })).headers().location;
  expect(await visit('fr-CA,fr;q=0.9,en;q=0.8')).toBe('/fr');
  expect(await visit('en-CA,en;q=0.9,fr;q=0.8')).toBe('/en');
});

test('every kind of page says that this is not advice', async ({ page }) => {
  for (const [path, text] of [['en', 'not financial, tax or legal advice'], ['fr/programs', 'pas un conseil financier'], ['en/start', 'not financial, tax or legal advice']] as const) {
    await page.goto(`/${path}`);
    await expect(page.getByRole('contentinfo').getByText(text)).toBeVisible();
  }
});

test('the site can be installed', async ({ request }) => {
  for (const locale of ['en', 'fr']) {
    const manifest = await (await request.get(`/${locale}/manifest.webmanifest`)).json() as { start_url: string; icons: { src: string }[] };
    expect(manifest.start_url).toBe(`/${locale}/overview`);
    for (const { src } of manifest.icons) expect((await request.get(src)).headers()['content-type']).toBe('image/png');
  }
});

test('security headers are set', async ({ request }) => {
  const headers = (await request.get('/en')).headers();
  expect(headers['content-security-policy']).toContain("frame-ancestors 'none'");
  expect(headers['strict-transport-security']).toBeDefined();
  expect(headers['x-content-type-options']).toBe('nosniff');
  expect(headers['x-robots-tag']).toContain('noindex');
  expect(headers['x-powered-by']).toBeUndefined();
});

test('an unknown page returns 404', async ({ request }) => {
  expect((await request.get('/de')).status()).toBe(404);
});

test('a visitor can search every program and narrow the list', async ({ page }) => {
  await page.goto('/en/programs');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('All programs');
  const rows = page.locator('ul.rows > li');
  const everything = await rows.count();
  await page.getByLabel('Which government?').selectOption('on');
  const ontario = await rows.count();
  expect(ontario).toBeGreaterThan(0);
  expect(ontario).toBeLessThan(everything);
  await expect(rows.filter({ hasText: 'Canada ·' })).toHaveCount(0);
  await page.getByLabel('What applies to you?').selectOption('retirement');
  expect(await rows.count()).toBeLessThan(ontario);
  await page.getByLabel('What applies to you?').selectOption('all');
  await page.getByLabel('Search').fill('dental');
  await expect(rows.first()).toContainText(/dental/i);
});

test('from 2027 the pay example works for other provinces and territories, but not for the ones still held back', async ({ page }) => {
  const t = MESSAGES.en;
  // The tables for the other provinces and territories start with 2027.
  await page.clock.setFixedTime(new Date('2027-02-01T12:00:00'));
  await page.goto('/en');
  const pick = page.getByLabel(t.home.tryPlace);
  await expect(pick).toBeVisible();
  await expect(pick).toHaveValue('on');
  const result = page.locator('[data-total=try]');
  const ontario = await result.innerText();
  const places = await pick.locator('option').allInnerTexts();
  expect(places).toEqual([...places].sort((a, b) => a.localeCompare(b, 'en')));
  expect(places).toContain(t.provinces.yt);
  expect(places).not.toContain(t.provinces.qc);
  expect(places).not.toContain(t.provinces.mb);
  await pick.selectOption({ label: t.provinces.ab });
  await expect(result).not.toHaveText(ontario);
  const parts = page.locator('.try .split li');
  await expect(parts).toHaveCount(4);
  await expect(parts.nth(2)).toContainText(t.pay.noProvincial);
  await expect(page.locator('.try').getByText(t.overview.basicProvince)).toBeVisible();
  await expect(page.locator('.try').getByText(t.home.tryNote(2027, t.provinces.ab))).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  await pick.selectOption({ label: t.provinces.on });
  await expect(result).toHaveText(ontario);
  await expect(parts.nth(2)).toContainText(t.pay.provincial);
});

for (const locale of ['en', 'fr'] as const) {
  test(`the pay example follows what is typed and refuses a wrong amount (${locale})`, async ({ page }) => {
    const h = MESSAGES[locale].home;
    await page.goto(`/${locale}`);
    const box = page.getByLabel(h.tryLabel);
    const result = page.locator('[data-total=try]');
    await expect(box).toBeEnabled();
    const before = await result.innerText();
    await box.fill('90000');
    await expect(result).not.toHaveText(before);
    await expect(page.locator('.try .split li')).toHaveCount(4);
    await expect(page.getByRole('slider')).toHaveValue('90000');
    await box.fill('abc');
    await expect(page.getByRole('main').getByRole('alert')).toHaveText(h.tryBad);
    await expect(result).toHaveCount(0);
  });
}

test('the pay example handles nothing, zero, cents, commas and the maximum, and the box, slider and chart share one maximum', async ({ page }) => {
  const h = MESSAGES.en.home;
  await page.goto('/en');
  const box = page.getByLabel(h.tryLabel);
  const result = page.locator('[data-total=try]');
  await expect(box).toBeEnabled();
  // Empty: a prompt, not an error and not an empty panel.
  await box.fill('');
  await expect(page.locator('.try').getByText(h.tryEmpty)).toBeVisible();
  await expect(page.getByRole('main').getByRole('alert')).toHaveCount(0);
  // Zero is an amount: four parts, all zero.
  await box.fill('0');
  await expect(result).toContainText('$0');
  await expect(page.locator('.try .split li')).toHaveCount(4);
  // A negative number and one dollar over the maximum get the same plain message.
  for (const wrong of ['-5', '250001']) {
    await box.fill(wrong);
    await expect(page.getByRole('main').getByRole('alert')).toHaveText(h.tryBad);
  }
  // Cents are rounded first, so the result is the same as for the whole dollar.
  await box.fill('55000');
  const whole = await result.innerText();
  await box.fill('55,000.49');
  await expect(result).toHaveText(whole);
  // The maximum works, and the slider and the chart stop at the same place.
  await box.fill('250000');
  await expect(page.getByRole('main').getByRole('alert')).toHaveCount(0);
  await expect(page.getByRole('slider')).toHaveAttribute('max', '250000');
  await expect(page.getByRole('slider')).toHaveValue('250000');
  await expect(page.locator('.try .chart')).toContainText('$250');
  // The result is announced when it changes.
  await expect(page.locator('.try [aria-live=polite]')).toHaveCount(1);
});

test('the figures and the calculator open on this year and can show the year about to start', async ({ page }) => {
  const t = MESSAGES.en;
  await page.clock.setFixedTime(new Date('2026-12-31T12:00:00'));
  await page.goto('/en');
  await expect(page.getByRole('heading', { name: t.home.board.title(2026) })).toBeVisible();
  const board = page.locator('.year-panel');
  await expect(board).toHaveAttribute('data-year', '2026');
  // The second CPP contribution is in the table.
  await expect(board.getByRole('rowheader', { name: /second additional rate/i })).toBeVisible();
  const first = await board.innerText();
  await page.getByRole('group', { name: t.home.board.year }).getByLabel('2027').check();
  await expect(page.getByRole('heading', { name: t.home.board.title(2027) })).toBeVisible();
  await expect(board).toHaveAttribute('data-year', '2027');
  expect(await board.innerText()).not.toBe(first);
  // Every data table has a name.
  expect(await page.locator('main table:not(:has(caption))').count()).toBe(0);
  // The calculator has its own year choice, and says what the later year leaves out.
  const result = page.locator('[data-total=try]');
  const now = await result.innerText();
  await page.locator('.try').getByLabel('2027').check();
  await expect(result).not.toHaveText(now);
  await expect(page.locator('.try [data-note=lift]')).toBeVisible();
  await expect(page.locator('.try').getByText(t.home.tryNote(2027, t.provinces.on))).toBeVisible();
});

test('on January 1 the page opens on the new year without a rebuild', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-01-01T09:00:00'));
  await page.goto('/en');
  await expect(page.locator('.year-panel')).toHaveAttribute('data-year', '2027');
  await expect(page.getByRole('heading', { name: MESSAGES.en.home.board.title(2027) })).toBeVisible();
  // The two deadlines of December 31 are gone from the coming dates.
  const coming = page.getByRole('table', { name: MESSAGES.en.home.board.dates });
  await expect(coming).toBeVisible();
  await expect(coming).not.toContainText('December 31, 2026');
});

test('in French the dollar sign comes after the amount in the pay box', async ({ page }) => {
  await page.goto('/fr');
  const sign = page.locator('.try .money > span');
  const box = page.getByLabel(MESSAGES.fr.home.tryLabel);
  const [signBox, inputBox] = [await sign.boundingBox(), await box.boundingBox()];
  expect(signBox && inputBox && signBox.x > inputBox.x + inputBox.width / 2).toBe(true);
  await page.goto('/en');
  const [enSign, enInput] = [await page.locator('.try .money > span').boundingBox(), await page.getByLabel(MESSAGES.en.home.tryLabel).boundingBox()];
  expect(enSign && enInput && enSign.x < enInput.x + enInput.width / 2).toBe(true);
});

test('the two menus in the header have different names', async ({ page }) => {
  await page.goto('/en');
  const names = await page.locator('header nav').evaluateAll((list) => list.map((n) => n.getAttribute('aria-label')));
  expect(new Set(names).size).toBe(names.length);
});
