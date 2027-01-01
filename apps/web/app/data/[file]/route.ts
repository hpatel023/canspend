import { JURISDICTIONS } from '@charles/data-schema';
import { notFound } from 'next/navigation';
import { listData, readData, shownPrograms } from '../../../lib/programs.ts';
import { HELD_TAX } from '../../../lib/tax-held.ts';

/** Public facts only: the verified program records and tax tables, written once when the site is built. */
export const dynamic = 'force-static';
export const dynamicParams = false;
export const generateStaticParams = (): { file: string }[] => [{ file: 'programs.json' }, { file: 'tax.json' }, { file: 'dates.json' }, { file: 'merchants.json' }, { file: 'planning.json' }];

export async function GET(_: Request, { params }: { params: Promise<{ file: string }> }): Promise<Response> {
  const { file } = await params;
  if (file === 'programs.json') return Response.json(await shownPrograms());
  if (file === 'dates.json' || file === 'merchants.json' || file === 'planning.json') return Response.json(await readData(file));
  if (file === 'tax.json') {
    const years = (await listData('tax')).filter((y) => /^\d{4}$/.test(y));
    const tables = await Promise.all(years.map(async (y) => {
      // Ontario has the full calculation. The other provinces and territories are there from the first year their numbers were recorded.
      const files = new Set(await listData(`tax/${y}`));
      const rest = JURISDICTIONS.filter((j) => j !== 'ca' && j !== 'on' && !HELD_TAX.includes(j) && files.has(`${j}.json`));
      const others = Object.fromEntries(await Promise.all(rest.map(async (j) => [j, await readData(`tax/${y}/${j}.json`)] as const)));
      return [y, { federal: await readData(`tax/${y}/ca.json`), ontario: await readData(`tax/${y}/on.json`), others }] as const;
    }));
    return Response.json(Object.fromEntries(tables));
  }
  notFound();
}
