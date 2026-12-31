import { TOPICS } from '@charles/eligibility';
import { expect, test } from 'vitest';
import { LIFE, PRIVATE_TOPICS } from '../lib/flow.ts';

test('every topic belongs to exactly one part of the Household page', () => {
  const placed = ['core', ...LIFE.flatMap((g) => g.topics as readonly string[]), ...PRIVATE_TOPICS];
  expect([...placed].sort()).toEqual(Object.keys(TOPICS).sort());
});
