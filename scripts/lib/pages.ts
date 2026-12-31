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

const page = (name: string, body: string, script = ''): string => `<!DOCTYPE html>
<html lang="en-CA"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, nofollow"><title>${name}</title>
<style>:root{color-scheme:light dark}body{margin:20vh auto;max-width:30rem;padding:0 1rem;font:1.125rem/1.55 system-ui,sans-serif;background:light-dark(#f5f6fb,#0e1322);color:light-dark(#161c33,#e8ebf6)}a{color:light-dark(#2647c8,#9db2ff);display:inline-block;padding:.5rem 1rem .5rem 0}</style>
</head><body><main><h1>${name}</h1>${body}</main>${script}</body></html>`;

/** The first page: goes to the browser's language, with links for anyone without scripts. */
export const firstPage = (name: string, base: string): string =>
  page(name, `<p><a href="${base}/en/">English</a> <a href="${base}/fr/" lang="fr-CA">Français</a></p>`, `<script>location.replace('${base}/'+(/^fr/i.test(navigator.language)?'fr':'en')+'/')</script>`);

export const missingPage = (name: string, base: string): string =>
  page(name, `<p>This page does not exist. <a href="${base}/en/">Go to the home page</a></p><p lang="fr-CA">Cette page n’existe pas. <a href="${base}/fr/">Aller à l’accueil</a></p>`);
