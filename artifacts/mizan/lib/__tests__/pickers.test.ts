import { describe, expect, it, vi } from 'vitest';
import { dateFromField, quickDates, shiftEnd, timeFromField, timeToField } from '../pickerValues';
import { onToast, showToast } from '../toast';

const NOW = new Date(2026, 11, 31, 23, 30);

describe('picker values', () => {
  it('reads Danish dates and falls back to today', () => {
    expect(dateFromField('28.03.2027')).toEqual(new Date(2027, 2, 28));
    expect(dateFromField('', NOW)).toEqual(new Date(2026, 11, 31));
    expect(dateFromField('31.02.2027', NOW)).toEqual(new Date(2026, 11, 31));
  });
  it('round trips 24-hour times, including the hour summer time skips', () => {
    for (const t of ['00:00', '02:30', '13:05', '23:59']) expect(timeToField(timeFromField(t, '12:00'))).toBe(t);
    expect(timeToField(timeFromField('', '07:00'))).toBe('07:00');
  });
  it('quick choices cross month and year ends', () => {
    expect(quickDates(['yesterday', 'today', 'tomorrow', 'nextWeek'], NOW).map((q) => q.value)).toEqual(['30.12.2026', '31.12.2026', '01.01.2027', '07.01.2027']);
  });
  it('keeps the length of an event when the start moves', () => {
    expect(shiftEnd('09:00', '14:00', '10:30')).toBe('15:30');
    expect(shiftEnd('09:00', '23:30', '10:00')).toBe('23:59');
    expect(shiftEnd('09:00', '14:00', '')).toBe('');
  });
});

describe('confirmations', () => {
  it('reach listeners until they unsubscribe', () => {
    const listener = vi.fn();
    const off = onToast(listener);
    showToast('Gemt');
    off();
    showToast('Gemt igen');
    expect(listener.mock.calls).toEqual([['Gemt']]);
  });
});
