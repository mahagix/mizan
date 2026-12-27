/**
 * Pure notification planner: which local notifications should exist right now.
 *
 * Native repeating triggers are used wherever the rule can be expressed by iOS,
 * so they keep firing without the app being opened. They follow the phone's
 * wall-clock time, also across daylight saving and time zone changes. Rules iOS
 * cannot express become a few dated notifications, renewed when the app is used.
 */
import { addDays, fromKey, hmToMinutes, isoWeekday, occursOn, parseHM, toKey } from './date';
import { isDone, isDue } from './habits';
import type { AppState, CalendarEvent, DateKey, Habit, NotificationCategory, ReminderFrequency } from './types';

export type Trigger =
  | { type: 'date'; at: number }
  | { type: 'daily'; hour: number; minute: number }
  /** weekday: 1 = Sunday ... 7 = Saturday (as iOS counts) */
  | { type: 'weekly'; weekday: number; hour: number; minute: number }
  | { type: 'monthly'; day: number; hour: number; minute: number }
  /** month: 0-11 */
  | { type: 'yearly'; month: number; day: number; hour: number; minute: number };

export interface PlannedNotification {
  /** Stable, so the same reminder is never scheduled twice. */
  id: string;
  category: NotificationCategory;
  /** Real title, only shown inside the app. */
  label: string;
  /** What the phone shows, possibly with content hidden. */
  title: string;
  body: string;
  trigger: Trigger;
  next: number;
}

export interface Plan {
  items: PlannedNotification[];
  /** Reminders left out, by reason. */
  omitted: { quiet: number; cap: number; limit: number };
}

/** iOS keeps at most 64 pending local notifications per app. */
export const MAX_PENDING = 60;
/** How many dated notifications stand in for a rule iOS cannot repeat. */
export const DATED_AHEAD = 4;

export const HIDDEN_TITLE = 'MIZAN';
export const HIDDEN_BODY = 'Du har en påmindelse';

/** Daily maximum for MIZAN's own nudges and habits. Reminders you create are never capped. */
const DAILY_CAP: Record<ReminderFrequency, number> = { minimal: 4, balanced: 8, frequent: 14 };
const NUDGE_PRIORITY = { morning: 0, habits: 1, evening: 2, weeklyReview: 3 };
const ALL_DAYS = [1, 2, 3, 4, 5, 6, 7];

export function inQuietHours(minutes: number, quietStart: string, quietEnd: string): boolean {
  const s = hmToMinutes(quietStart);
  const e = hmToMinutes(quietEnd);
  if (s === e) return false;
  return s < e ? minutes >= s && minutes < e : minutes >= s || minutes < e;
}

function at(key: DateKey, hour: number, minute: number): Date {
  const d = fromKey(key);
  d.setHours(hour, minute, 0, 0);
  return d;
}

/** The next time a trigger fires after `after`, in the phone's time. */
export function nextFire(t: Trigger, after: Date): Date | null {
  if (t.type === 'date') return t.at > after.getTime() ? new Date(t.at) : null;
  const today = toKey(after);
  // Far enough to reach the next yearly date.
  for (let i = 0; i <= 366; i++) {
    const key = addDays(today, i);
    const day = fromKey(key);
    if (t.type === 'weekly' && day.getDay() + 1 !== t.weekday) continue;
    if (t.type === 'monthly' && day.getDate() !== t.day) continue;
    if (t.type === 'yearly' && (day.getMonth() !== t.month || day.getDate() !== t.day)) continue;
    const fire = at(key, t.hour, t.minute);
    if (fire > after) return fire;
  }
  return null;
}

type Draft = Omit<PlannedNotification, 'title' | 'body' | 'next'> & { detail: string };

export function planNotifications(state: AppState, now: Date = new Date()): Plan {
  const n = state.settings.notifications;
  const omitted = { quiet: 0, cap: 0, limit: 0 };
  if (!n.enabled || !state.onboarded) return { items: [], omitted };

  const today = toKey(now);
  const drafts: Draft[] = [];
  const quiet = (hm: string) => inQuietHours(hmToMinutes(hm), n.quietStart, n.quietEnd);

  const dated = (base: Omit<Draft, 'id' | 'trigger'> & { id: string }, fire: Date) => {
    if (fire > now) drafts.push({ ...base, id: `${base.id}:at${fire.getTime()}`, trigger: { type: 'date', at: fire.getTime() } });
  };

  /**
   * Use the repeating trigger unless it would fire before the series starts;
   * then schedule the first few dates instead.
   */
  const series = (base: Omit<Draft, 'trigger'>, repeat: Exclude<Trigger, { type: 'date' }> | null, first: Date, dates: () => Date[]) => {
    const next = repeat && nextFire(repeat, now);
    if (repeat && next && next >= first) drafts.push({ ...base, trigger: repeat });
    else dates().forEach((d) => dated(base, d));
  };

  /** Up to DATED_AHEAD future dates from `from` on which `matches` holds. */
  const upcoming = (from: DateKey, matches: (k: DateKey) => boolean, fireOn: (k: DateKey) => Date) => {
    const out: Date[] = [];
    let key = from > today ? from : today;
    for (let i = 0; i < 1500 && out.length < DATED_AHEAD; i++, key = addDays(key, 1)) {
      if (matches(key) && fireOn(key) > now) out.push(fireOn(key));
    }
    return out;
  };

  if (n.categories.calendar) {
    for (const ev of state.events) planEvent(ev);
  }

  function planEvent(ev: CalendarEvent) {
    const minutes = ev.reminderMinutes;
    if (minutes === undefined) return;
    const { h, m } = parseHM(ev.allDay ? '09:00' : ev.start ?? '09:00');
    const fireFor = (key: DateKey) =>
      // Whole days keep the same clock time across daylight saving.
      minutes % 1440 === 0 ? at(addDays(key, -minutes / 1440), h, m) : new Date(at(key, h, m).getTime() - minutes * 60000);

    const first = fireFor(ev.date);
    const early = toKey(first) < ev.date;
    const time = ev.allDay ? 'Hele dagen' : `Kl. ${ev.start}`;
    const detail = early ? `Kommende: ${time.toLowerCase()}` : time;
    const base = { id: `mizan:ev:${ev.id}`, category: 'calendar' as const, label: ev.title, detail };

    if (ev.recurrence === 'none') return dated(base, first);

    const clock = { hour: first.getHours(), minute: first.getMinutes() };
    const occurrence = fromKey(ev.date);
    const sameMonth = first.getMonth() === occurrence.getMonth() && first.getFullYear() === occurrence.getFullYear();
    let repeat: Exclude<Trigger, { type: 'date' }> | null = null;
    if (ev.recurrence === 'daily') repeat = { type: 'daily', ...clock };
    if (ev.recurrence === 'weekly') repeat = { type: 'weekly', weekday: first.getDay() + 1, ...clock };
    // iOS cannot express "last day of the month" or 29 February.
    if (ev.recurrence === 'monthly' && occurrence.getDate() <= 28 && sameMonth) repeat = { type: 'monthly', day: first.getDate(), ...clock };
    if (ev.recurrence === 'yearly' && sameMonth && !(first.getMonth() === 1 && occurrence.getDate() > 28)) {
      repeat = { type: 'yearly', month: first.getMonth(), day: first.getDate(), ...clock };
    }
    series(base, repeat, first, () => upcoming(ev.date, (k) => occursOn(ev, k), fireFor));
  }

  if (n.categories.custom) {
    for (const r of state.reminders) {
      if (!r.enabled) continue;
      if (quiet(r.time)) {
        if (r.repeat !== 'once' || at(r.date, 0, 0) >= at(today, 0, 0)) omitted.quiet++;
        continue;
      }
      const { h, m } = parseHM(r.time);
      const fireOn = (k: DateKey) => at(k, h, m);
      const base = { id: `mizan:rem:${r.id}`, category: 'custom' as const, label: r.title, detail: 'Påmindelse' };
      const first = fireOn(r.date);
      if (r.repeat === 'once') dated(base, first);
      else if (r.repeat === 'daily') series(base, { type: 'daily', hour: h, minute: m }, first, () => upcoming(r.date, () => true, fireOn));
      else {
        const days = r.repeat === 'weekly' ? [isoWeekday(r.date)] : [1, 2, 3, 4, 5];
        for (const iso of days) {
          series({ ...base, id: `${base.id}:w${iso}` }, { type: 'weekly', weekday: (iso % 7) + 1, hour: h, minute: m }, first, () =>
            upcoming(r.date, (k) => isoWeekday(k) === iso, fireOn),
          );
        }
      }
    }
  }

  // MIZAN's own nudges and habits, which have a daily maximum.
  interface Nudge {
    id: string;
    category: keyof typeof NUDGE_PRIORITY;
    label: string;
    detail: string;
    time: string;
    days: number[];
    habit?: Habit;
  }
  const nudges: Nudge[] = [];
  const add = (x: Nudge) => (quiet(x.time) ? void omitted.quiet++ : void nudges.push(x));

  if (n.categories.morning) add({ id: 'mizan:morning', category: 'morning', label: 'Godmorgen', detail: 'Se dagens prioriteter og rutiner i MIZAN.', time: n.morningTime, days: ALL_DAYS });
  if (n.categories.evening) add({ id: 'mizan:evening', category: 'evening', label: 'Aftenrefleksion', detail: 'Et øjeblik til at se tilbage på dagen.', time: n.eveningTime, days: ALL_DAYS });
  if (n.categories.weeklyReview) add({ id: 'mizan:weekly', category: 'weeklyReview', label: 'Ugentlig gennemgang', detail: 'Se tilbage på ugen og planlæg den næste.', time: n.weeklyReviewTime, days: [n.weeklyReviewDay] });
  if (n.categories.habits) {
    for (const h of state.habits) {
      if (h.archived || !h.reminderTime) continue;
      const base = { id: `mizan:habit:${h.id}`, category: 'habits' as const, label: h.title, detail: 'Vane-påmindelse', time: h.reminderTime };
      if (h.routine === 'holiday') {
        // Only due on days marked as holiday, so these can never repeat.
        if (quiet(base.time)) {
          omitted.quiet++;
          continue;
        }
        const { h: hour, m } = parseHM(base.time);
        Object.keys(state.dayModes)
          .filter((k) => k >= today && isDue(h, k, state.dayModes[k]) && !isDone(state, h.id, k))
          .sort()
          .slice(0, DATED_AHEAD)
          .forEach((k) => dated(base, at(k, hour, m)));
        continue;
      }
      const days = h.days.length ? h.days : h.routine === 'weekend' ? [6, 7] : ALL_DAYS;
      add({ ...base, days, habit: h });
    }
  }

  const cap = DAILY_CAP[state.profile?.reminderFrequency ?? 'balanced'];
  const allowed = new Map<Nudge, number[]>(nudges.map((x) => [x, []]));
  const capped = new Set<Nudge>();
  for (const iso of ALL_DAYS) {
    nudges
      .filter((x) => x.days.includes(iso))
      .sort((a, b) => NUDGE_PRIORITY[a.category] - NUDGE_PRIORITY[b.category] || a.time.localeCompare(b.time))
      .forEach((x, i) => (i < cap ? allowed.get(x)!.push(iso) : capped.add(x)));
  }
  omitted.cap = capped.size;

  for (const [x, days] of allowed) {
    const { h: hour, m: minute } = parseHM(x.time);
    const base = { id: x.id, category: x.category, label: x.label, detail: x.detail };
    /** Done today, or a rest, sick or holiday day. */
    const skip = (k: DateKey) => !!x.habit && (!isDue(x.habit, k, state.dayModes[k] ?? 'normal') || isDone(state, x.habit.id, k));
    const weekly: Draft[] = [];
    for (const iso of days) {
      const trigger = { type: 'weekly' as const, weekday: (iso % 7) + 1, hour, minute };
      let fire = nextFire(trigger, now)!;
      if (!skip(toKey(fire))) {
        weekly.push({ ...base, id: `${x.id}:w${iso}`, trigger });
        continue;
      }
      // A repeating trigger cannot skip one date: book the following week instead.
      for (let i = 0; i < 8 && skip(toKey(fire)); i++) fire = at(addDays(toKey(fire), 7), hour, minute);
      dated({ ...base, id: `${x.id}:w${iso}` }, fire);
    }
    if (weekly.length === 7) drafts.push({ ...base, id: `${x.id}:daily`, trigger: { type: 'daily', hour, minute } });
    else drafts.push(...weekly);
  }

  const planned: PlannedNotification[] = [];
  for (const { detail, ...d } of drafts) {
    const next = nextFire(d.trigger, now);
    if (!next) continue;
    planned.push({
      ...d,
      title: n.hideContent ? HIDDEN_TITLE : d.label,
      body: n.hideContent ? HIDDEN_BODY : detail,
      next: next.getTime(),
    });
  }
  // Repeated/legacy source rows can share a stable notification ID. Keep one
  // scheduled reminder per logical ID without changing or removing user data.
  const unique = new Map<string, PlannedNotification>();
  for (const item of planned) if (!unique.has(item.id)) unique.set(item.id, item);
  const items = [...unique.values()];
  items.sort((a, b) => a.next - b.next || a.id.localeCompare(b.id));
  omitted.limit = Math.max(0, items.length - MAX_PENDING);
  return { items: items.slice(0, MAX_PENDING), omitted };
}
