import { notFound } from 'next/navigation';
import { listData, readData, shownPrograms } from '../../../lib/programs.ts';

/** Public facts only: the verified program records and tax tables, written once when the site is built. */
export const dynamic = 'force-static';
export const dynamicParams = false;
export const generateStaticParams = (): { file: string }[] => [{ file: 'programs.json' }, { file: 'tax.json' }, { file: 'dates.json' }, { file: 'merchants.json' }];

export async function GET(_: Request, { params }: { params: Promise<{ file: string }> }): Promise<Response> {
  const { file } = await params;
  if (file === 'programs.json') return Response.json(await shownPrograms());
  if (file === 'dates.json' || file === 'merchants.json') return Response.json(await readData(file));
  if (file === 'tax.json') {
    const years = (await listData('tax')).filter((y) => /^\d{4}$/.test(y));
    const tables = await Promise.all(years.map(async (y) => [y, { federal: await readData(`tax/${y}/ca.json`), ontario: await readData(`tax/${y}/on.json`) }] as const));
    return Response.json(Object.fromEntries(tables));
  }
  notFound();
}
