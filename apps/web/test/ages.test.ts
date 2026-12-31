import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Program } from '@charles/data-schema';
import { describe, expect, it } from 'vitest';
import { STAGES } from '../lib/ages.ts';

const folder = join(import.meta.dirname, '..', '..', '..', 'data', 'programs');
const programs = new Map(readdirSync(folder, { recursive: true }).map(String).filter((f) => f.endsWith('.json')).map((f) => {
  const p = JSON.parse(readFileSync(join(folder, f), 'utf8')) as Program;
  return [p.id, p];
}));

describe('money by age', () => {
  it.each(STAGES.flatMap((s) => s.programs.map((id) => [s.id, id] as const)))('%s: %s is a checked program that is open', (_, id) => {
    const p = programs.get(id);
    expect(p?.reviewStatus).toMatch(/verified|published/);
    expect(p?.status).not.toBe('closed');
  });
});
