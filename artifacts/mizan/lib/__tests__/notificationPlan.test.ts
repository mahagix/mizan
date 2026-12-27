import { describe, expect, it } from 'vitest';
import { HIDDEN_BODY, HIDDEN_TITLE, inQuietHours, MAX_PENDING, nextFire, planNotifications, Trigger } from '../notificationPlan';
import { DEFAULT_SETTINGS, initialState } from '../defaults';
import { computePrayerTimes } from '../prayer';
import type { AppState, CalendarEvent, CustomReminder, Habit, NotificationSettings, Profile } from '../types';

const NOW = new Date(2026, 11, 15, 8, 0, 0); // Tue 15 Dec 2026 08:00 local

const profile: Profile = {
  memberId: 'm1', name: 'Test', values: [], ambitions: '', workDays: [1, 2, 3, 4, 5],
  familyResponsibilities: '', fitnessGoals: '', financialGoals: '', educationGoals: '', spiritualGoals: '',
  reminderFrequency: 'balanced', coachingStyle: 'balanced', createdAt: '',
};

const OFF = { morning: false, habits: true, calendar: true, evening: false, weeklyReview: false, custom: true };

function make(p: Partial<AppState> = {}, n: Partial<NotificationSettings> = {}): AppState {
  return {
    ...initialState(),
    onboarded: true,
    profile,
    settings: { ...DEFAULT_SETTINGS, notifications: { ...DEFAULT_SETTINGS.notifications, enabled: true, categories: OFF, ...n } },
    ...p,
  };
}

const ev = (p: Partial<CalendarEvent> = {}): CalendarEvent => ({
  id: 'e1', title: 'Tandlæge', categoryId: 'c', date: '2026-12-15', allDay: false, start: '14:00',
  recurrence: 'none', reminderMinutes: 30, visibility: 'private', memberIds: [], notes: '', ownerId: 'm1', createdAt: '', ...p,
});
const habit = (p: Partial<Habit> = {}): Habit => ({
  id: 'h1', title: 'Gå tur', routine: 'evening', days: [], reminderTime: '18:00', archived: false, createdAt: '2026-12-01T00:00:00.000Z', ...p,
});
const rem = (p: Partial<CustomReminder> = {}): CustomReminder => ({
  id: 'r1', title: 'Medicin', time: '12:00', repeat: 'daily', date: '2026-12-15', enabled: true, createdAt: '', ...p,
});

const items = (s: AppState, now = NOW) => planNotifications(s, now).items;
const triggers = (s: AppState, now = NOW) => items(s, now).map((x) => x.trigger);
const day = (ms: number) => new Date(ms).getDate();

describe('basics', () => {
  it('handles quiet hours across midnight', () => {
    expect(inQuietHours(23 * 60, '22:30', '06:00')).toBe(true);
    expect(inQuietHours(12 * 60, '22:30', '06:00')).toBe(false);
    expect(inQuietHours(0, '00:00', '00:00')).toBe(false);
  });
  it('plans nothing when disabled or before onboarding', () => {
    expect(items(initialState())).toEqual([]);
    expect(items(make({ reminders: [rem()] }, { enabled: false }))).toEqual([]);
  });
  it('lists everything in the order it will fire, with unique ids', () => {
    const list = items(make({ events: [ev({ date: '2027-03-01' }), ev({ id: 'e2' })], reminders: [rem({ repeat: 'weekdays' })], habits: [habit()] }));
    expect(list.map((x) => x.next)).toEqual(list.map((x) => x.next).sort((a, b) => a - b));
    expect(new Set(list.map((x) => x.id)).size).toBe(list.length);
    expect(list.every((x) => x.next > NOW.getTime())).toBe(true);
  });
});

describe('native repeating triggers', () => {
  it('creates one stable morning ID and de-duplicates colliding source rows without changing stored data', () => {
    const sameReminder = rem({ id: 'same', title: 'Morgen' });
    const state = make(
      { reminders: [sameReminder, { ...sameReminder, title: 'Morgen (kopi)' }] },
      { categories: { ...OFF, morning: true } },
    );
    const planned = items(state);
    expect(planned.filter((x) => x.id === 'mizan:morning:daily')).toHaveLength(1);
    expect(new Set(planned.map((x) => x.id)).size).toBe(planned.length);
    expect(state.reminders).toHaveLength(2);
  });
  it('uses one repeat for daily reminders, nudges and habits', () => {
    const s = make({ reminders: [rem()], habits: [habit()] }, { categories: { ...OFF, morning: true } });
    expect(triggers(s).map((t) => t.type)).toEqual(['daily', 'daily', 'daily']);
  });
  it('uses weekly repeats for weekdays and weekends', () => {
    expect(triggers(make({ reminders: [rem({ repeat: 'weekdays' })] })).map((t) => (t as any).weekday).sort()).toEqual([2, 3, 4, 5, 6]);
    expect(triggers(make({ habits: [habit({ routine: 'weekend' })] })).map((t) => (t as any).weekday).sort()).toEqual([1, 7]);
  });
  it('repeats recurring events natively where iOS can', () => {
    const t = (p: Partial<CalendarEvent>) => triggers(make({ events: [ev(p)] }))[0];
    expect(t({ recurrence: 'daily' })).toEqual({ type: 'daily', hour: 13, minute: 30 });
    expect(t({ recurrence: 'weekly', reminderMinutes: 1440 })).toEqual({ type: 'weekly', weekday: 2, hour: 14, minute: 0 });
    expect(t({ recurrence: 'monthly' })).toEqual({ type: 'monthly', day: 15, hour: 13, minute: 30 });
    expect(t({ recurrence: 'yearly' })).toEqual({ type: 'yearly', month: 11, day: 15, hour: 13, minute: 30 });
  });
  it('books dates instead when iOS cannot express the rule', () => {
    const month = items(make({ events: [ev({ date: '2026-12-31', recurrence: 'monthly' })] }));
    expect(month.map((x) => day(x.next))).toEqual([31, 31, 28, 31]);
    expect(month.every((x) => x.trigger.type === 'date')).toBe(true);
  });
  it('does not start a repeat before the series begins', () => {
    const list = items(make({ reminders: [rem({ date: '2027-01-10' })] }));
    expect(list).toHaveLength(4);
    expect(new Date(list[0].next)).toEqual(new Date(2027, 0, 10, 12, 0));
  });
  it('schedules one-off reminders far ahead', () => {
    expect(items(make({ events: [ev({ date: '2027-06-01' })] }))).toHaveLength(1);
    expect(items(make({ reminders: [rem({ repeat: 'once', date: '2027-06-01' })] }))).toHaveLength(1);
  });
});

describe('habits that are done or paused', () => {
  it('skips only today and keeps repeating the other days', () => {
    const list = items(make({ habits: [habit()], completions: { h1: ['2026-12-15'] } }));
    expect(list).toHaveLength(7);
    expect(list.filter((x) => x.trigger.type === 'weekly')).toHaveLength(6);
    expect(day(list.find((x) => x.trigger.type === 'date')!.next)).toBe(22);
    expect(list.some((x) => day(x.next) === 15)).toBe(false);
  });
  it('does the same on a sick day, and returns to one daily repeat afterwards', () => {
    const s = make({ habits: [habit()], dayModes: { '2026-12-15': 'ill' } });
    expect(items(s).some((x) => day(x.next) === 15)).toBe(false);
    expect(triggers(s, new Date(2026, 11, 15, 19, 0))).toEqual([{ type: 'daily', hour: 18, minute: 0 }]);
  });
  it('holiday habits only fire on marked holidays', () => {
    const h = habit({ routine: 'holiday' });
    expect(items(make({ habits: [h] }))).toEqual([]);
    expect(items(make({ habits: [h], dayModes: { '2026-12-15': 'vacation' } }))).toHaveLength(1);
  });
});

describe('editing and deleting', () => {
  it('removes notifications for deleted, archived or switched-off items', () => {
    expect(items(make({ events: [], reminders: [rem({ enabled: false })], habits: [habit({ archived: true }), habit({ id: 'h2', reminderTime: undefined })] }))).toEqual([]);
    expect(items(make({ events: [ev({ reminderMinutes: undefined })] }))).toEqual([]);
  });
});

describe('limits and feedback', () => {
  it('stays within the iOS limit and reports what waits', () => {
    const reminders = Array.from({ length: 70 }, (_, i) => rem({ id: `r${i}` }));
    const plan = planNotifications(make({ reminders }), NOW);
    expect(plan.items).toHaveLength(MAX_PENDING);
    expect(plan.omitted.limit).toBe(10);
  });
  it('caps habits per day but not reminders you created', () => {
    const habits = Array.from({ length: 10 }, (_, i) => habit({ id: `h${i}` }));
    const plan = planNotifications(make({ habits, reminders: [rem()] }), NOW);
    expect(plan.items.filter((x) => x.category === 'habits')).toHaveLength(8);
    expect(plan.items.some((x) => x.category === 'custom')).toBe(true);
    expect(plan.omitted.cap).toBe(2);
  });
  it('reports quiet hours; calendar reminders bypass them', () => {
    const plan = planNotifications(make({ events: [ev({ start: '23:30', reminderMinutes: 0 })], reminders: [rem({ time: '23:00' })] }), NOW);
    expect(plan.items.map((x) => x.category)).toEqual(['calendar']);
    expect(plan.omitted.quiet).toBe(1);
  });
});

describe('privacy', () => {
  it('hides titles and details from the lock screen but keeps them in the app', () => {
    const [x] = items(make({ events: [ev()] }, { hideContent: true }));
    expect([x.title, x.body, x.label]).toEqual([HIDDEN_TITLE, HIDDEN_BODY, 'Tandlæge']);
  });
});

describe('daylight saving (Europe/Copenhagen)', () => {
  const daily: Trigger = { type: 'daily', hour: 7, minute: 0 };
  it('keeps the clock time when the clocks change', () => {
    const before = nextFire(daily, new Date(2027, 2, 27, 0, 0))!; // winter
    const after = nextFire(daily, new Date(2027, 2, 28, 0, 0))!; // summer
    expect([before.getHours(), after.getHours()]).toEqual([7, 7]);
    expect(after.getTime() - before.getTime()).toBe(23 * 3600_000);
  });
  it('a reminder one day before keeps its clock time', () => {
    const [x] = items(make({ events: [ev({ date: '2027-03-28', reminderMinutes: 1440 })] }), new Date(2027, 2, 1));
    expect(new Date(x.next)).toEqual(new Date(2027, 2, 27, 14, 0));
  });
  it('calculated prayer times shift with summer time and follow the location', () => {
    const cph = DEFAULT_SETTINGS.prayer;
    const hour = (d: number) => computePrayerTimes(new Date(2027, 2, d), cph).dhuhr.getHours();
    expect([hour(27), hour(28)]).toEqual([12, 13]);
    const west = computePrayerTimes(new Date(2027, 2, 27), { ...cph, longitude: cph.longitude - 15 });
    expect(west.dhuhr.getTime() - computePrayerTimes(new Date(2027, 2, 27), cph).dhuhr.getTime()).toBeGreaterThan(59 * 60_000);
  });
});
