import { LOCALES, MESSAGES, isLocale } from '../../../lib/i18n.ts';
import { BASE, PRODUCT_NAME } from '../../../lib/product.ts';

export const dynamic = 'force-static';
export const dynamicParams = false;
export const generateStaticParams = (): { locale: string }[] => LOCALES.map((locale) => ({ locale }));

/** Lets a phone or computer add the site to its home screen. Nothing is kept for use without a connection. */
export async function GET(_: Request, { params }: { params: Promise<{ locale: string }> }): Promise<Response> {
  const { locale } = await params;
  if (!isLocale(locale)) return new Response(null, { status: 404 });
  return new Response(JSON.stringify({
    id: `${BASE}/`, name: PRODUCT_NAME, short_name: PRODUCT_NAME, description: MESSAGES[locale].description, lang: `${locale}-CA`,
    start_url: `${BASE}/${locale}/overview`, scope: `${BASE}/`, display: 'standalone', background_color: '#f3f5f9', theme_color: '#061a40',
    icons: [
      { src: `${BASE}/icon-192.png`, sizes: '192x192', type: 'image/png' },
      { src: `${BASE}/icon-512.png`, sizes: '512x512', type: 'image/png' },
      { src: `${BASE}/icon-512.png`, sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }), { headers: { 'Content-Type': 'application/manifest+json' } });
}
