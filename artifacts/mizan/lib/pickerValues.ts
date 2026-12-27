/** Conversions between picker values and the text formats the forms already use. */
import { addDays, formatDanishDate, fromKey, hmToMinutes, isValidHM, minutesToHM, parseDanishDate, parseHM, todayKey } from './date';
import type { TimeHM } from './types';

/** DD.MM.ÅÅÅÅ -> Date for the picker; today if empty or invalid. */
export function dateFromField(value: string, now = new Date()): Date {
  return fromKey(parseDanishDate(value) ?? todayKey(now));
}

/** A fixed winter day, so daylight saving can never shift a chosen time. */
export function timeFromField(value: string, fallback: TimeHM): Date {
  const { h, m } = parseHM(isValidHM(value) ? value : fallback);
  return new Date(2001, 0, 15, h, m);
}

export const timeToField = (d: Date): TimeHM => minutesToHM(d.getHours() * 60 + d.getMinutes());

export type QuickDate = 'yesterday' | 'today' | 'tomorrow' | 'nextWeek';

const QUICK: Record<QuickDate, { label: string; offset: number }> = {
  yesterday: { label: 'I går', offset: -1 },
  today: { label: 'I dag', offset: 0 },
  tomorrow: { label: 'I morgen', offset: 1 },
  nextWeek: { label: 'Om en uge', offset: 7 },
};

export function quickDates(keys: QuickDate[], now = new Date()) {
  return keys.map((k) => ({ label: QUICK[k].label, value: formatDanishDate(addDays(todayKey(now), QUICK[k].offset)) }));
}

/** Keep the event's length when the start moves, without passing midnight. */
export function shiftEnd(oldStart: string, newStart: string, end: string): string {
  if (!isValidHM(end) || !isValidHM(newStart)) return end;
  const length = isValidHM(oldStart) ? hmToMinutes(end) - hmToMinutes(oldStart) : 60;
  return minutesToHM(Math.min(hmToMinutes(newStart) + (length > 0 ? length : 60), 23 * 60 + 59));
}
