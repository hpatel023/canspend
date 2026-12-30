import { readFileSync } from 'node:fs';
import { KeyDates } from '@charles/data-schema';
import { describe, expect, test } from 'vitest';
import { type Who, calendarFile, datesFor } from '../lib/calendar.ts';

const all = KeyDates.parse(JSON.parse(readFileSync(new URL('../../../data/dates.json', import.meta.url), 'utf8')));
const nobody: Who = { province: 'bc', selfEmployed: false, receiving: new Set(), likely: new Set() };
const TODAY = '2026-12-30';

describe('dates for a household', () => {
  test('everyone sees the RRSP and filing deadlines, and the unconfirmed one says so', () => {
    const events = datesFor(all, nobody, TODAY, 'en');
    expect(events.map((e) => e.date)).toEqual(['2027-03-01', '2027-04-30']);
    expect(events[0]?.note).toBeUndefined();
    expect(events[1]?.note).toContain('has not posted');
  });
  test('payment days need a program that is received, not only likely', () => {
    const count = (who: Partial<Who>): number => datesFor(all, { ...nobody, ...who }, TODAY, 'fr').filter((e) => e.id.startsWith('pay-ccb')).length;
    expect(count({ likely: new Set(['canada-child-benefit']) })).toBe(0);
    expect(count({ receiving: new Set(['canada-child-benefit']) })).toBe(12);
  });
  test('a deadline shows for a program that is only likely', () => {
    expect(datesFor(all, { ...nobody, likely: new Set(['registered-disability-savings-plan']) }, TODAY, 'en')[0]).toMatchObject({ date: '2026-12-31' });
  });
  test('provincial and self-employed dates stay with the people they are for', () => {
    const ids = (who: Partial<Who>): string => datesFor(all, { ...nobody, ...who }, TODAY, 'en').map((e) => e.id).join(' ');
    expect(ids({ province: 'on' })).toContain('pay-otb');
    expect(ids({ province: 'ab' })).not.toContain('pay-otb');
    expect(ids({ selfEmployed: true })).toContain('file-self-employed-2026-2027-06-15');
    expect(ids({})).not.toContain('instalments');
  });
  test('unconfirmed 2027 deadlines fall on working days', () => {
    // CRA moves a due date that falls on a weekend, so a weekend date here would be wrong.
    for (const d of all.filter((x) => !x.confirmed)) for (const date of d.dates) expect([0, 6]).not.toContain(new Date(`${date}T00:00:00Z`).getUTCDay());
  });
});

test('the calendar file has whole-day events, short lines and escaped text', () => {
  const file = calendarFile([{ id: 'x-2026-12-31', date: '2026-12-31', title: 'Dernier jour, à l’épicerie; '.repeat(6), note: 'a\nb', url: 'https://www.canada.ca/' }], TODAY);
  expect(file).toContain('DTSTART;VALUE=DATE:20261231\r\n');
  expect(file).toContain('DTEND;VALUE=DATE:20270101\r\n');
  expect(file).toContain('DESCRIPTION:a\\nb\r\n');
  for (const line of file.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
  expect(file.replaceAll('\r\n ', '')).toContain(`SUMMARY:${'Dernier jour\\, à l’épicerie\\; '.repeat(6)}`);
});
