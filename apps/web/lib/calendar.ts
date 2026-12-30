import { addDays, addMonths } from '@charles/budget';
import type { KeyDate } from '@charles/data-schema';
import type { Province } from '@charles/tax-engine';

export interface CalendarEvent {
  /** Stable, so importing a newer file updates the same entry. */
  id: string;
  date: string;
  title: string;
  note?: string;
  url?: string;
}

export interface Who {
  province: Province;
  selfEmployed: boolean;
  /** Programs someone here receives. Their payment days are shown. */
  receiving: ReadonlySet<string>;
  /** Programs someone here likely can use. Their deadlines are shown. */
  likely: ReadonlySet<string>;
}

/** The official dates that matter to one household, from `today` for a year. */
export function datesFor(all: readonly KeyDate[], who: Who, today: string, locale: 'en' | 'fr'): CalendarEvent[] {
  const end = addMonths(today, 12);
  const applies = (d: KeyDate): boolean => {
    if (d.provinces && !d.provinces.includes(who.province)) return false;
    if (d.who === 'self-employed') return who.selfEmployed;
    if (d.who === 'program') return d.programs.some((id) => who.receiving.has(id) || (d.kind === 'deadline' && who.likely.has(id)));
    return true;
  };
  return all
    .filter(applies)
    .flatMap((d) => d.dates.filter((date) => date >= today && date <= end).map((date): CalendarEvent => ({ id: `${d.id}-${date}`, date, title: d.name[locale], url: d.url[locale], ...(d.note ? { note: d.note[locale] } : {}) })))
    .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
}

const escape = (text: string): string => text.replaceAll('\\', '\\\\').replaceAll(';', '\\;').replaceAll(',', '\\,').replaceAll('\n', '\\n');
/** RFC 5545 allows 75 bytes a line. Longer lines continue after a line break and a space. */
function fold(line: string): string {
  const bytes = new TextEncoder();
  let out = '';
  let size = 0;
  for (const char of line) {
    const length = bytes.encode(char).length;
    if (size + length > 74) {
      out += '\r\n ';
      size = 1;
    }
    out += char;
    size += length;
  }
  return out;
}

/** A calendar file of all-day events. It holds no amounts. */
export function calendarFile(events: readonly CalendarEvent[], stamp: string): string {
  const day = (date: string): string => date.replaceAll('-', '');
  const lines = events.flatMap((e) => [
    'BEGIN:VEVENT', `UID:${e.id}@canspend`, `DTSTAMP:${day(stamp)}T000000Z`, `DTSTART;VALUE=DATE:${day(e.date)}`, `DTEND;VALUE=DATE:${day(addDays(e.date, 1))}`,
    `SUMMARY:${escape(e.title)}`, ...(e.note ? [`DESCRIPTION:${escape(e.note)}`] : []), ...(e.url ? [`URL:${e.url}`] : []), 'TRANSP:TRANSPARENT', 'END:VEVENT',
  ]);
  return `${['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//CanSpend//Dates//EN', ...lines, 'END:VCALENDAR'].map(fold).join('\r\n')}\r\n`;
}
