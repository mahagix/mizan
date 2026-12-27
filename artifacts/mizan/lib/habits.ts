import { addDays, isoWeekday, toKey } from './date';
import type { AppState, DateKey, DayMode, Habit } from './types';

export const ROUTINE_LABELS: Record<Habit['routine'], string> = {
  morning: 'Morgen',
  day: 'Dagtimer',
  evening: 'Aften',
  weekend: 'Weekend',
  holiday: 'Ferie',
};

export const DAY_MODE_LABELS: Record<DayMode, string> = {
  normal: 'Almindelig dag',
  rest: 'Hviledag',
  ill: 'Syg',
  vacation: 'Ferie',
};

/** The day the habit was created, in the phone's local time. */
export function createdDay(h: Habit): DateKey {
  const created = new Date(h.createdAt);
  return Number.isNaN(created.getTime()) ? h.createdAt.slice(0, 10) : toKey(created);
}

/**
 * Is the habit scheduled on this date? Paused days (rest/ill/vacation)
 * are not due — they are never counted as missed.
 * Holiday-routine habits are only due on vacation days; all others pause on vacation.
 */
export function isDue(h: Habit, key: DateKey, mode: DayMode = 'normal'): boolean {
  if (h.archived) return false;
  if (key < createdDay(h)) return false;
  if (h.days.length > 0 && !h.days.includes(isoWeekday(key))) return false;
  if (h.routine === 'holiday') return mode === 'vacation';
  if (h.routine === 'weekend' && h.days.length === 0 && isoWeekday(key) < 6) return false;
  return mode === 'normal';
}

export function isDone(state: Pick<AppState, 'completions'>, habitId: string, key: DateKey): boolean {
  return (state.completions[habitId] ?? []).includes(key);
}

export interface DayProgress {
  due: number;
  done: number;
  /** null when nothing is due (displayed as "intet planlagt", never as 0%) */
  percent: number | null;
}

export function dayProgress(state: Pick<AppState, 'habits' | 'completions' | 'dayModes'>, key: DateKey): DayProgress {
  const mode = state.dayModes[key] ?? 'normal';
  const due = state.habits.filter((h) => isDue(h, key, mode));
  const done = due.filter((h) => isDone(state, h.id, key)).length;
  return {
    due: due.length,
    done,
    percent: due.length === 0 ? null : Math.round((done / due.length) * 100),
  };
}

export interface HabitStats {
  dueDays: number;
  doneDays: number;
  /** null when the habit has no recorded due days yet */
  rate: number | null;
  last7: { key: DateKey; due: boolean; done: boolean; mode: DayMode }[];
}

/** Statistics strictly from recorded data in the window ending on `endKey`. */
export function habitStats(
  state: Pick<AppState, 'completions' | 'dayModes'>,
  h: Habit,
  endKey: DateKey,
  windowDays = 30,
): HabitStats {
  let dueDays = 0;
  let doneDays = 0;
  for (let i = 0; i < windowDays; i++) {
    const k = addDays(endKey, -i);
    const mode = state.dayModes[k] ?? 'normal';
    if (isDue(h, k, mode)) {
      dueDays++;
      if (isDone(state, h.id, k)) doneDays++;
    }
  }
  const last7 = Array.from({ length: 7 }, (_, i) => {
    const k = addDays(endKey, i - 6);
    const mode = state.dayModes[k] ?? 'normal';
    return { key: k, due: isDue(h, k, mode), done: isDone(state, h.id, k), mode };
  });
  return { dueDays, doneDays, rate: dueDays === 0 ? null : Math.round((doneDays / dueDays) * 100), last7 };
}
