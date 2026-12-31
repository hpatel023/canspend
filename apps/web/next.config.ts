import { join } from 'node:path';
import type { NextConfig } from 'next';

const isDev = process.env.NODE_ENV === 'development';

// Inline scripts are allowed because Next.js needs them for static pages.
// docs/threat-model.md requires a stricter policy before accounts exist (Phase 5).
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

const shared: NextConfig = {
  poweredByHeader: false,
  turbopack: { root: join(import.meta.dirname, '..', '..') },
};

/** Plain files for GitHub Pages. It cannot send headers or redirects, so scripts/build-pages.ts writes those into the pages. */
const files: NextConfig = { ...shared, output: 'export', trailingSlash: true, basePath: process.env.NEXT_PUBLIC_BASE_PATH ?? '' };

const server: NextConfig = {
  ...shared,
  headers: () =>
    Promise.resolve([
      {
        source: '/:path*',
        headers: [
          { key: 'Content-Security-Policy', value: csp },
          { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          // Previews must not appear in search results. Remove for public program pages (Phase 11).
          { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
        ],
      },
    ]),
  // The browser's language picks the first page, without middleware (it would run outside Canada).
  redirects: () =>
    Promise.resolve([
      { source: '/', has: [{ type: 'header' as const, key: 'accept-language', value: '(?:fr|FR).*' }], destination: '/fr', permanent: false },
      { source: '/', destination: '/en', permanent: false },
    ]),
};

export default process.env.STATIC_SITE === '1' ? files : server;
