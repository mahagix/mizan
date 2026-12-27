import type { CalendarEvent, DateKey, TimeHM } from './types';

export const DA_WEEKDAYS = ['mandag', 'tirsdag', 'onsdag', 'torsdag', 'fredag', 'lørdag', 'søndag'];
export const DA_WEEKDAYS_SHORT = ['Man', 'Tir', 'Ons', 'Tor', 'Fre', 'Lør', 'Søn'];
export const DA_MONTHS = [
  'januar', 'februar', 'marts', 'april', 'maj', 'juni',
  'juli', 'august', 'september', 'oktober', 'november', 'december',
];
export const DA_MONTHS_SHORT = ['jan', 'feb', 'mar', 'apr', 'maj', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];

const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);

export function toKey(d: Date): DateKey {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function fromKey(key: DateKey): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function todayKey(now: Date = new Date()): DateKey {
  return toKey(now);
}

export function addDays(key: DateKey, n: number): DateKey {
  const d = fromKey(key);
  d.setDate(d.getDate() + n);
  return toKey(d);
}

export function addMonths(key: DateKey, n: number): DateKey {
  const d = fromKey(key);
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + n);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, last));
  return toKey(d);
}

/** ISO weekday 1=Mon..7=Sun */
export function isoWeekday(key: DateKey): number {
  const w = fromKey(key).getDay();
  return w === 0 ? 7 : w;
}

export function startOfWeek(key: DateKey): DateKey {
  return addDays(key, 1 - isoWeekday(key));
}

export function isoWeekNumber(key: DateKey): number {
  const d = fromKey(key);
  const target = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const dayNr = (target.getDay() + 6) % 7;
  target.setDate(target.getDate() - dayNr + 3);
  const firstThursday = new Date(target.getFullYear(), 0, 4);
  const diff = target.getTime() - firstThursday.getTime();
  return 1 + Math.round((diff / 86400000 - 3 + ((firstThursday.getDay() + 6) % 7)) / 7);
}

export function daysInMonth(year: number, month0: number): number {
  return new Date(year, month0 + 1, 0).getDate();
}

/** "tirsdag d. 15. december" */
export function formatLongDate(key: DateKey): string {
  const d = fromKey(key);
  return `${DA_WEEKDAYS[isoWeekday(key) - 1]} d. ${d.getDate()}. ${DA_MONTHS[d.getMonth()]}`;
}

/** "15. dec. 2026" */
export function formatShortDate(key: DateKey, withYear = true): string {
  const d = fromKey(key);
  return `${d.getDate()}. ${DA_MONTHS_SHORT[d.getMonth()]}.${withYear ? ` ${d.getFullYear()}` : ''}`;
}

export function formatMonthYear(key: DateKey): string {
  const d = fromKey(key);
  const m = DA_MONTHS[d.getMonth()];
  return `${m.charAt(0).toUpperCase()}${m.slice(1)} ${d.getFullYear()}`;
}

export function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function greeting(now: Date = new Date()): string {
  const h = now.getHours();
  if (h < 5) return 'God nat';
  if (h < 10) return 'Godmorgen';
  if (h < 12) return 'God formiddag';
  if (h < 18) return 'God eftermiddag';
  return 'God aften';
}

export function parseHM(t: TimeHM): { h: number; m: number } {
  const [h, m] = t.split(':').map(Number);
  return { h, m };
}

export function hmToMinutes(t: TimeHM): number {
  const { h, m } = parseHM(t);
  return h * 60 + m;
}

export function minutesToHM(mins: number): TimeHM {
  const m = ((Math.round(mins) % 1440) + 1440) % 1440;
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
}

export function isValidHM(t: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
}

export function isValidDateKey(k: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(k)) return false;
  return toKey(fromKey(k)) === k;
}

/** Danish DD.MM.ÅÅÅÅ -> DateKey, or null */
export function parseDanishDate(s: string): DateKey | null {
  const m = s.trim().match(/^(\d{1,2})[.\-/](\d{1,2})[.\-/](\d{4})$/);
  if (!m) return null;
  const key = `${m[3]}-${pad(Number(m[2]))}-${pad(Number(m[1]))}`;
  return isValidDateKey(key) ? key : null;
}

export function formatDanishDate(key: DateKey): string {
  const d = fromKey(key);
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`;
}

/** Does a (possibly recurring) event occur on the given date? */
export function occursOn(ev: Pick<CalendarEvent, 'date' | 'recurrence'>, key: DateKey): boolean {
  if (key < ev.date) return false;
  if (key === ev.date) return true;
  const a = fromKey(ev.date);
  const b = fromKey(key);
  switch (ev.recurrence) {
    case 'none':
      return false;
    case 'daily':
      return true;
    case 'weekly':
      return isoWeekday(ev.date) === isoWeekday(key);
    case 'monthly': {
      // Clamp to month end (e.g. 31st -> 30th/28th)
      const last = daysInMonth(b.getFullYear(), b.getMonth());
      return b.getDate() === Math.min(a.getDate(), last);
    }
    case 'yearly': {
      if (a.getMonth() !== b.getMonth()) return false;
      const last = daysInMonth(b.getFullYear(), b.getMonth());
      return b.getDate() === Math.min(a.getDate(), last);
    }
  }
}

export function eventsOn<T extends CalendarEvent>(events: T[], key: DateKey): T[] {
  return events
    .filter((e) => occursOn(e, key))
    .sort((x, y) => {
      if (x.allDay !== y.allDay) return x.allDay ? -1 : 1;
      return (x.start ?? '').localeCompare(y.start ?? '');
    });
}

export function newId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

export const formatDKK = (n: number) =>
  new Intl.NumberFormat('da-DK', { style: 'currency', currency: 'DKK' }).format(n);
