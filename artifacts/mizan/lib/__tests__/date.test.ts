import { describe, expect, it } from 'vitest';
import { addMonths, eventsOn, isoWeekNumber, isValidHM, occursOn, parseDanishDate, startOfWeek } from '../date';
import type { CalendarEvent } from '../types';

const ev = (p: Partial<CalendarEvent>): CalendarEvent => ({
  id: 'e',
  title: 'T',
  categoryId: 'c',
  date: '2026-01-31',
  allDay: false,
  start: '10:00',
  recurrence: 'none',
  visibility: 'private',
  memberIds: [],
  notes: '',
  ownerId: 'o',
  createdAt: '',
  ...p,
});

describe('recurrence', () => {
  it('does not occur before the first date', () => {
    expect(occursOn(ev({ recurrence: 'daily' }), '2026-01-30')).toBe(false);
  });
  it('one-off only on its date', () => {
    expect(occursOn(ev({}), '2026-01-31')).toBe(true);
    expect(occursOn(ev({}), '2026-02-01')).toBe(false);
  });
  it('weekly on the same weekday', () => {
    const e = ev({ date: '2026-12-15', recurrence: 'weekly' });
    expect(occursOn(e, '2026-12-22')).toBe(true);
    expect(occursOn(e, '2026-12-23')).toBe(false);
  });
  it('monthly clamps to month end', () => {
    const e = ev({ recurrence: 'monthly' });
    expect(occursOn(e, '2026-02-28')).toBe(true);
    expect(occursOn(e, '2026-04-30')).toBe(true);
    expect(occursOn(e, '2026-03-31')).toBe(true);
    expect(occursOn(e, '2026-03-30')).toBe(false);
  });
  it('yearly handles leap days', () => {
    const e = ev({ date: '2028-02-29', recurrence: 'yearly' });
    expect(occursOn(e, '2029-02-28')).toBe(true);
    expect(occursOn(e, '2032-02-29')).toBe(true);
    expect(occursOn(e, '2032-02-28')).toBe(false);
  });
  it('sorts all-day first, then by start', () => {
    const list = eventsOn([ev({ id: 'b', start: '12:00' }), ev({ id: 'a', allDay: true, start: undefined }), ev({ id: 'c', start: '08:00' })], '2026-01-31');
    expect(list.map((e) => e.id)).toEqual(['a', 'c', 'b']);
  });
});

describe('date helpers', () => {
  it('parses Danish dates strictly', () => {
    expect(parseDanishDate('15.12.2026')).toBe('2026-12-15');
    expect(parseDanishDate('1.2.2026')).toBe('2026-02-01');
    expect(parseDanishDate('31.02.2026')).toBeNull();
    expect(parseDanishDate('2026-12-15')).toBeNull();
  });
  it('validates HH:mm', () => {
    expect(isValidHM('07:05')).toBe(true);
    expect(isValidHM('24:00')).toBe(false);
    expect(isValidHM('7:05')).toBe(false);
  });
  it('weeks start on Monday and use ISO numbers', () => {
    expect(startOfWeek('2026-12-20')).toBe('2026-12-14');
    expect(isoWeekNumber('2026-12-15')).toBe(51);
    expect(isoWeekNumber('2027-01-01')).toBe(53);
  });
  it('addMonths clamps the day', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
  });
});
