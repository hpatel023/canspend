/** Dates are YYYY-MM-DD text, worked out in UTC so a time zone can never move a day. */
const DAY = 86_400_000;
const at = (date: string): number => {
  const ms = Date.parse(`${date}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(ms) || new Date(ms).toISOString().slice(0, 10) !== date) throw new RangeError(`Not a date: "${date}"`);
  return ms;
};
export const isDate = (text: string): boolean => {
  try {
    at(text);
    return true;
  } catch {
    return false;
  }
};
export const addDays = (date: string, days: number): string => new Date(at(date) + days * DAY).toISOString().slice(0, 10);
export const daysBetween = (from: string, to: string): number => (at(to) - at(from)) / DAY;

/** Same day of a later month, or that month's last day when it is shorter. `day` keeps the 31st from drifting to the 28th. */
export function addMonths(date: string, months: number, day = Number(date.slice(8))): string {
  at(date);
  const index = Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7)) - 1 + months;
  const year = Math.floor(index / 12);
  const month = index - year * 12 + 1;
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(Math.min(day, last)).padStart(2, '0')}`;
}

/** Whole months from one date to a later one. */
export function monthsBetween(from: string, to: string): number {
  at(to);
  const months = (Number(to.slice(0, 4)) - Number(from.slice(0, 4))) * 12 + Number(to.slice(5, 7)) - Number(from.slice(5, 7));
  return addMonths(from, months) > to ? months - 1 : months;
}
