import { createHash } from 'node:crypto';

const hash = (script: string): string => `'sha256-${createHash('sha256').update(script).digest('base64')}'`;

/**
 * GitHub Pages cannot send security headers, so the policy goes into each page. It must come before any script.
 * Only the inline scripts that were in the page when it was built may run, each named by its hash.
 */
export function withPolicy(built: string): string {
  // With a font in the site, Next.js adds a hint to connect early to "/". On a project site that is another address, so it goes.
  const html = built.replace(/<link rel="preconnect" href="\/"[^>]*>/g, '');
  const inline = [...html.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)].map((m) => hash(m[1] ?? ''));
  const policy = [
    "default-src 'self'", `script-src ${["'self'", ...new Set(inline)].join(' ')}`, "style-src 'self' 'unsafe-inline'", "img-src 'self' data:",
    "object-src 'none'", "base-uri 'none'", "form-action 'self'",
  ].join('; ');
  const at = /<head[^>]*>/.exec(html);
  if (!at) throw new Error('A page has no <head>, so its security policy cannot be added.');
  const end = at.index + at[0].length;
  return `${html.slice(0, end)}<meta http-equiv="Content-Security-Policy" content="${policy}"/><meta name="referrer" content="strict-origin-when-cross-origin"/>${html.slice(end)}`;
}

/** The address of a built page, or null for the two pages that are not content: the language chooser and the "not found" page. */
export function pagePath(file: string): string | null {
  const path = file.replaceAll('\\', '/');
  return /^(en|fr)\//.test(path) ? `/${path.replace(/index\.html$/, '').replace(/\.html$/, '/')}` : null;
}

const attr = (text: string): string => text.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');

/**
 * Tells search engines and link previews which address is the real one for a page, where its other language is,
 * and what to show when the link is shared. `site` is the address of the folder the site is served from.
 */
export function withLinks(built: string, site: string, file: string, name: string): string {
  const path = pagePath(file);
  if (path === null) return built;
  const other = path.startsWith('/en/') ? `/fr/${path.slice(4)}` : `/en/${path.slice(4)}`;
  const [en, fr] = path.startsWith('/en/') ? [path, other] : [other, path];
  const title = /<title>([^<]*)<\/title>/.exec(built)?.[1] ?? name;
  const description = /<meta name="description" content="([^"]*)"/.exec(built)?.[1] ?? '';
  const tags = [
    `<link rel="canonical" href="${site}${path}"/>`,
    `<link rel="alternate" hreflang="en-CA" href="${site}${en}"/>`, `<link rel="alternate" hreflang="fr-CA" href="${site}${fr}"/>`, `<link rel="alternate" hreflang="x-default" href="${site}${en}"/>`,
    `<meta property="og:type" content="website"/>`, `<meta property="og:site_name" content="${attr(name)}"/>`, `<meta property="og:title" content="${title}"/>`,
    ...(description ? [`<meta property="og:description" content="${description}"/>`] : []),
    `<meta property="og:url" content="${site}${path}"/>`, `<meta property="og:locale" content="${path.startsWith('/fr/') ? 'fr_CA' : 'en_CA'}"/>`, `<meta property="og:image" content="${site}/icon-512.png"/>`,
  ].join('');
  const at = built.indexOf('</head>');
  if (at < 0) throw new Error(`${file} has no </head>, so its links cannot be added.`);
  return `${built.slice(0, at)}${tags}${built.slice(at)}`;
}

/** Every content page, for search engines. */
export const siteMap = (site: string, files: readonly string[], day: string): string =>
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${files.flatMap((f) => { const path = pagePath(f); return path === null ? [] : [`<url><loc>${site}${path}</loc><lastmod>${day}</lastmod></url>`]; }).sort().join('\n')}\n</urlset>\n`;

const page = (name: string, body: string, script = ''): string => `<!DOCTYPE html>
<html lang="en-CA"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, nofollow"><title>${name}</title>
<style>html{color-scheme:light dark;background:light-dark(#f4f5f7,#0d0f13)}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:1.5rem;box-sizing:border-box;font:1.0625rem/1.55 system-ui,sans-serif;color:light-dark(#14171c,#eef0f4)}main{width:100%;max-width:28rem;padding:2rem;box-sizing:border-box;background:light-dark(#fff,#16191f);border:1px solid light-dark(#dcdfe4,#2b303a);border-top:3px solid #c8101e;border-radius:6px}h1{margin:0 0 1rem;font:800 1.75rem/1.1 system-ui,sans-serif;letter-spacing:-.03em}p{margin:0 0 .75rem}a{display:inline-block;margin:.25rem .5rem .25rem 0;padding:.5rem 1.125rem;border:1px solid light-dark(#14171c,#eef0f4);border-radius:4px;color:inherit;font-weight:600;text-decoration:none}a:hover,a:focus-visible{background:light-dark(#14171c,#eef0f4);color:light-dark(#fff,#14171c)}a:focus-visible{outline:3px solid #c8101e;outline-offset:2px}</style>
</head><body><main><h1>${name}</h1>${body}</main>${script}</body></html>`;

/** The first page: goes to the browser's language, with links for anyone without scripts. */
export const firstPage = (name: string, base: string): string =>
  page(name, `<p><a href="${base}/en/">English</a> <a href="${base}/fr/" lang="fr-CA">Français</a></p>`, `<script>location.replace('${base}/'+(/^fr/i.test(navigator.language)?'fr':'en')+'/')</script>`);

export const missingPage = (name: string, base: string): string =>
  page(name, `<p>This page does not exist. <a href="${base}/en/">Go to the home page</a></p><p lang="fr-CA">Cette page n’existe pas. <a href="${base}/fr/">Aller à l’accueil</a></p>`);
