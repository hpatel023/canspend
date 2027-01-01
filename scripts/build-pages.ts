import { spawnSync } from 'node:child_process';
import { readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { PRODUCT_NAME, REPOSITORY } from '../apps/web/lib/product.ts';
import { firstPage, missingPage, siteMap, withLinks, withPolicy } from './lib/pages.ts';

/** Builds the site as plain files in apps/web/out, for GitHub Pages. BASE_PATH is the folder it is served from, such as /canspend. */
const base = process.env.BASE_PATH ?? '';
if (!/^(\/[\w.-]+)?$/.test(base)) throw new Error('BASE_PATH must be empty or look like /name');

const web = join(import.meta.dirname, '..', 'apps', 'web');
// Both folders hold only build output. Finder can add a file while they are cleared, so this tries again.
for (const made of ['.next', 'out']) await rm(join(web, made), { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
const built = spawnSync('npm', ['run', 'build'], { cwd: web, stdio: 'inherit', env: { ...process.env, STATIC_SITE: '1', NEXT_PUBLIC_BASE_PATH: base } });
if (built.status !== 0) process.exit(1);

const out = join(web, 'out');
await writeFile(join(out, 'index.html'), firstPage(PRODUCT_NAME, base));
await writeFile(join(out, '404.html'), missingPage(PRODUCT_NAME, base));
// Without this file, GitHub leaves out folders whose names start with an underscore.
await writeFile(join(out, '.nojekyll'), '');
const pages = (await readdir(out, { recursive: true })).filter((f) => f.endsWith('.html'));
// The full address of the site. GitHub Pages serves a project from the owner's address, in a folder named after the repository.
const owner = /github\.com\/([^/]+)\//.exec(REPOSITORY)?.[1] ?? '';
const site = `${process.env.SITE_ORIGIN ?? `https://${owner}.github.io`}${base}`;
await Promise.all(pages.map(async (f) => { await writeFile(join(out, f), withLinks(withPolicy(await readFile(join(out, f), 'utf8')), site, f, PRODUCT_NAME)); }));
await writeFile(join(out, 'sitemap.xml'), siteMap(site, pages, new Date().toISOString().slice(0, 10)));
console.log(`${String(pages.length)} pages written to apps/web/out for ${base || '/'}`);
