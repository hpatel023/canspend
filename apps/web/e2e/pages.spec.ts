import { existsSync } from 'node:fs';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { type Page, expect, test } from '@playwright/test';
import { MESSAGES } from '../lib/i18n.ts';

const BASE = process.env.BASE_PATH ?? '/canspend';
const OUT = join(import.meta.dirname, '..', 'out');

/** Collects anything the browser refused or failed to run. */
function problems(page: Page): string[] {
  const list: string[] = [];
  page.on('pageerror', (e) => list.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') list.push(m.text()); });
  page.on('response', (r) => { if (r.status() >= 400) list.push(`${String(r.status())} ${r.url()}`); });
  return list;
}

for (const [language, home] of [['fr-CA', 'fr'], ['en-CA', 'en']] as const) {
  test.describe(language, () => {
    test.use({ locale: language });
    test(`the first page opens in the browser's language (${home})`, async ({ page }) => {
      const bad = problems(page);
      await page.goto(`${BASE}/`);
      await expect(page).toHaveURL(`${BASE}/${home}/`);
      expect(bad).toEqual([]);
    });
  });
}

test('the whole path from the first question to a claim works from plain files', async ({ page }) => {
  const bad = problems(page);
  const sent: string[] = [];
  // GET and HEAD carry no content, so nothing typed can leave with them.
  page.on('request', (r) => { if (!['GET', 'HEAD'].includes(r.method()) || new URL(r.url()).host !== '127.0.0.1:3200') sent.push(r.url()); });
  const t = MESSAGES.en;
  await page.goto(`${BASE}/en/`);
  await page.getByRole('link', { name: t.start, exact: true }).first().click();
  const next = page.getByRole('button', { name: t.common.next, exact: true });
  await page.getByLabel(t.pay.provinceTitle).selectOption('on');
  await page.getByRole('radio').first().check();
  await next.click();
  await page.getByLabel(t.onboarding.birthDate).fill('1994-05-10');
  await next.click();
  await page.getByRole('radio', { name: t.relationships.single, exact: true }).check();
  await next.click();
  await next.click();
  await page.getByRole('checkbox', { name: t.flow.sources.job[0] }).check();
  await next.click();
  await page.getByLabel(t.onboarding.pay).fill('1900');
  await next.click();
  await next.click();
  await page.getByRole('link', { name: t.flow.toPlan }).click();
  await expect(page.getByRole('heading', { level: 1, name: t.overview.title })).toBeVisible();
  for (const tab of ['pay', 'benefits', 'budget', 'bills', 'plans', 'taxes', 'settings'] as const) {
    const link = page.getByRole('navigation', { name: t.nav.label }).getByRole('link', { name: t.nav[tab], exact: true });
    if (!(await link.isVisible())) await page.getByRole('button', { name: t.common.more, exact: true }).click();
    await link.click();
    await expect(page).toHaveURL(`${BASE}/en/${tab}/`);
    // On a phone the menu closes after a choice, so the link may be out of sight.
    await expect(page.getByRole('navigation', { name: t.nav.label, includeHidden: true }).getByRole('link', { name: t.nav[tab], exact: true, includeHidden: true })).toHaveAttribute('aria-current', 'page');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  }
  await page.getByRole('link', { name: 'Français' }).click();
  await expect(page).toHaveURL(`${BASE}/fr/settings/`);
  expect(bad).toEqual([]);
  expect(sent).toEqual([]);
});

test('a missing page says so', async ({ request }) => {
  const response = await request.get(`${BASE}/en/nothing-here`);
  expect(response.status()).toBe(404);
  expect(await response.text()).toContain('This page does not exist');
});

test('every page has its own script policy, stays out of search results, and links only to pages that exist', async () => {
  const pages = (await readdir(OUT, { recursive: true })).filter((f) => f.endsWith('.html'));
  expect(pages.length).toBeGreaterThan(500);
  const broken = new Set<string>();
  for (const file of pages) {
    const html = await readFile(join(OUT, file), 'utf8');
    const policy = /<head[^>]*><meta http-equiv="Content-Security-Policy" content="([^"]*)"/.exec(html)?.[1] ?? '';
    const scripts = policy.split('; ').find((d) => d.startsWith('script-src')) ?? '';
    if (!scripts.includes("'self'") || scripts.includes('unsafe')) broken.add(`policy: ${file}`);
    if (!/<meta name="robots" content="noindex/.test(html)) broken.add(`robots: ${file}`);
    for (const [, address = ''] of html.matchAll(/(?:href|src)="(\/[^"#?]*)/g)) {
      const path = address.slice(BASE.length);
      const target = path.endsWith('/') ? `${path}index.html` : path;
      if (!address.startsWith(`${BASE}/`) || !existsSync(join(OUT, target))) broken.add(address);
    }
  }
  expect([...broken]).toEqual([]);
});

test('every content page names its own address and its other language, and the sitemap lists them all', async () => {
  const pages = (await readdir(OUT, { recursive: true })).filter((f) => /^(en|fr)[\\/]/.test(f) && f.endsWith('index.html'));
  const map = await readFile(join(OUT, 'sitemap.xml'), 'utf8');
  const broken: string[] = [];
  for (const file of pages) {
    const html = await readFile(join(OUT, file), 'utf8');
    const path = `/${file.replaceAll('\\', '/').replace(/index\.html$/, '')}`;
    const own = /<link rel="canonical" href="([^"]*)"/.exec(html)?.[1] ?? '';
    if (!own.startsWith('https://') || !own.endsWith(`${BASE}${path}`)) broken.push(`canonical: ${file}`);
    const other = path.startsWith('/en/') ? `/fr/${path.slice(4)}` : `/en/${path.slice(4)}`;
    const alternates = [...html.matchAll(/<link rel="alternate" hreflang="([^"]*)" href="([^"]*)"/g)].map((m) => `${m[1] ?? ''} ${(m[2] ?? '').split(BASE)[1] ?? ''}`);
    if (!alternates.includes(`${path.startsWith('/en/') ? 'fr-CA' : 'en-CA'} ${other}`) || !existsSync(join(OUT, other, 'index.html'))) broken.push(`other language: ${file}`);
    if (!/<meta property="og:title" content="[^"]+"/.test(html) || !/<meta property="og:image" content="https:[^"]+icon-512\.png"/.test(html)) broken.push(`sharing: ${file}`);
    if (!map.includes(`<loc>${own}</loc>`)) broken.push(`sitemap: ${file}`);
  }
  expect(pages.length).toBeGreaterThan(500);
  expect(broken).toEqual([]);
});
