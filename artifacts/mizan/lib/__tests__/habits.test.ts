import { describe, expect, it } from 'vitest';
import { dayProgress, habitStats, isDue } from '../habits';
import type { Habit } from '../types';

const habit = (p: Partial<Habit> = {}): Habit => ({
  id: 'h1',
  title: 'Læs Koran',
  routine: 'morning',
  days: [],
  archived: false,
  createdAt: '2026-12-01T08:00:00.000Z',
  ...p,
});

describe('isDue', () => {
  it('is not due before it was created', () => {
    expect(isDue(habit(), '2026-11-30')).toBe(false);
    expect(isDue(habit(), '2026-12-01')).toBe(true);
  });
  it('respects weekdays', () => {
    const h = habit({ days: [1, 3] }); // Mon, Wed
    expect(isDue(h, '2026-12-14')).toBe(true); // Monday
    expect(isDue(h, '2026-12-15')).toBe(false); // Tuesday
  });
  it('pauses on rest, illness and vacation', () => {
    expect(isDue(habit(), '2026-12-15', 'rest')).toBe(false);
    expect(isDue(habit(), '2026-12-15', 'ill')).toBe(false);
    expect(isDue(habit(), '2026-12-15', 'vacation')).toBe(false);
  });
  it('holiday routines are only due on vacation days', () => {
    const h = habit({ routine: 'holiday' });
    expect(isDue(h, '2026-12-15')).toBe(false);
    expect(isDue(h, '2026-12-15', 'vacation')).toBe(true);
  });
  it('weekend routines default to Saturday and Sunday', () => {
    const h = habit({ routine: 'weekend' });
    expect(isDue(h, '2026-12-19')).toBe(true);
    expect(isDue(h, '2026-12-18')).toBe(false);
  });
  it('archived habits are never due', () => {
    expect(isDue(habit({ archived: true }), '2026-12-15')).toBe(false);
  });
});

describe('progress and stats use only recorded data', () => {
  it('returns null percent when nothing is due', () => {
    const p = dayProgress({ habits: [habit()], completions: {}, dayModes: { '2026-12-15': 'ill' } }, '2026-12-15');
    expect(p).toEqual({ due: 0, done: 0, percent: null });
  });
  it('counts done out of due', () => {
    const p = dayProgress({ habits: [habit(), habit({ id: 'h2' })], completions: { h1: ['2026-12-15'] }, dayModes: {} }, '2026-12-15');
    expect(p).toEqual({ due: 2, done: 1, percent: 50 });
  });
  it('paused days are excluded from the rate, not counted as missed', () => {
    const s = habitStats(
      { completions: { h1: ['2026-12-14'] }, dayModes: { '2026-12-15': 'ill' } },
      habit({ createdAt: '2026-12-14T00:00:00.000Z' }),
      '2026-12-15',
    );
    expect(s.dueDays).toBe(1);
    expect(s.doneDays).toBe(1);
    expect(s.rate).toBe(100);
  });
  it('rate is null for a habit with no due days yet', () => {
    const s = habitStats({ completions: {}, dayModes: {} }, habit({ createdAt: '2026-12-20T00:00:00.000Z' }), '2026-12-15');
    expect(s.rate).toBeNull();
  });
});
