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
<style>html{color-scheme:dark;background:#0c1233}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:1.5rem;box-sizing:border-box;font:1.125rem/1.55 system-ui,sans-serif;background:linear-gradient(135deg,#0c1233 15%,#1d2b7d);color:#dfe4fb}main{max-width:32rem}h1{margin:0 0 1rem;font:400 3rem/1 Georgia,'Times New Roman',serif;color:#fff}p{margin:0 0 .75rem}a{display:inline-block;margin:.25rem .5rem .25rem 0;padding:.5rem 1.125rem;border:1px solid #cdd6ff;border-radius:999px;color:#fff;font-weight:600;text-decoration:none}a:hover,a:focus-visible{background:#fff;color:#1b2a86}a:focus-visible{outline:3px solid #ffc14d;outline-offset:2px}</style>
</head><body><main><h1>${name}</h1>${body}</main>${script}</body></html>`;

/** The first page: goes to the browser's language, with links for anyone without scripts. */
export const firstPage = (name: string, base: string): string =>
  page(name, `<p><a href="${base}/en/">English</a> <a href="${base}/fr/" lang="fr-CA">Français</a></p>`, `<script>location.replace('${base}/'+(/^fr/i.test(navigator.language)?'fr':'en')+'/')</script>`);

export const missingPage = (name: string, base: string): string =>
  page(name, `<p>This page does not exist. <a href="${base}/en/">Go to the home page</a></p><p lang="fr-CA">Cette page n’existe pas. <a href="${base}/fr/">Aller à l’accueil</a></p>`);
