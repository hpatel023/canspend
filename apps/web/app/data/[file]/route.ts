import { JURISDICTIONS } from '@charles/data-schema';
import { notFound } from 'next/navigation';
import { listData, readData, shownPrograms } from '../../../lib/programs.ts';

/** Public facts only: the verified program records and tax tables, written once when the site is built. */
export const dynamic = 'force-static';
export const dynamicParams = false;
export const generateStaticParams = (): { file: string }[] => [{ file: 'programs.json' }, { file: 'tax.json' }, { file: 'dates.json' }, { file: 'merchants.json' }];

/** Recorded but not shown. Manitoba: the payroll guide for 2027 and CRA's page of 2026 brackets give different thresholds, and nothing official explains why. See docs/PROGRESS.md. */
const HELD: readonly string[] = ['mb'];

export async function GET(_: Request, { params }: { params: Promise<{ file: string }> }): Promise<Response> {
  const { file } = await params;
  if (file === 'programs.json') return Response.json(await shownPrograms());
  if (file === 'dates.json' || file === 'merchants.json') return Response.json(await readData(file));
  if (file === 'tax.json') {
    const years = (await listData('tax')).filter((y) => /^\d{4}$/.test(y));
    const tables = await Promise.all(years.map(async (y) => {
      // Ontario has the full calculation. The other provinces and territories are there from the first year their numbers were recorded.
      const files = new Set(await listData(`tax/${y}`));
      const rest = JURISDICTIONS.filter((j) => j !== 'ca' && j !== 'on' && !HELD.includes(j) && files.has(`${j}.json`));
      const others = Object.fromEntries(await Promise.all(rest.map(async (j) => [j, await readData(`tax/${y}/${j}.json`)] as const)));
      return [y, { federal: await readData(`tax/${y}/ca.json`), ontario: await readData(`tax/${y}/on.json`), others }] as const;
    }));
    return Response.json(Object.fromEntries(tables));
  }
  notFound();
}
