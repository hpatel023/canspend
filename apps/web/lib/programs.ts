import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { type Program, inputsUsed } from '@charles/data-schema';
import { QUESTIONS, type TopicId } from '@charles/eligibility';

const DATA = join(process.cwd(), '..', '..', 'data');

/** Reads a file from data/. `npm run check` validates every record, so the shape is not checked again here. */
export const readData = async (path: string): Promise<unknown> => JSON.parse(await readFile(join(DATA, path), 'utf8')) as unknown;
export const listData = async (path: string): Promise<string[]> => (await readdir(join(DATA, path), { recursive: true })).sort();

/** The programs shown on the site. Drafts and unverified records never leave the repository. */
export async function shownPrograms(): Promise<Program[]> {
  const names = (await listData('programs')).filter((n) => n.endsWith('.json'));
  const all = (await Promise.all(names.map((n) => readData(`programs/${n}`)))) as Program[];
  return all.filter((p) => p.reviewStatus === 'verified' || p.reviewStatus === 'published');
}

/** The life events a program is about, read from the questions its rules need. A program that only needs basic facts has none. */
export function topicsOf(program: Program): TopicId[] {
  const used = inputsUsed(program.eligibility);
  return [...new Set(QUESTIONS.filter((q) => used.has(q.input)).flatMap((q) => [q.topic, ...(q.also ?? [])]))].filter((topic) => topic !== 'core');
}

/** Today in Toronto, as YYYY-MM-DD. The pages are built on computers set to universal time, which is already tomorrow in the evening here. */
export const buildDay = (now = new Date()): string => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto' }).format(now);
