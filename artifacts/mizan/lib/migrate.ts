/**
 * Validates and migrates stored data. Pure, so it can be tested.
 * It never throws away the original: when `repaired` is true the caller must
 * keep a copy of the raw text before saving the result.
 */
import { DEFAULT_CATEGORIES, DEFAULT_SETTINGS, initialState } from './defaults';
import { isValidDateKey, isValidHM } from './date';
import type { AppState } from './types';

export const CURRENT_VERSION = 1;

export class StateError extends Error {
  constructor(public reason: 'corrupt' | 'newer') {
    super(reason);
  }
}

type Obj = Record<string, any>;

/** migrations[n] turns version n data into version n + 1. Add one per schema change. */
const migrations: Record<number, (s: Obj) => Obj> = {};

const isObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === 'string';
const isDate = (v: unknown) => isStr(v) && isValidDateKey(v);
const isTime = (v: unknown) => isStr(v) && isValidHM(v);
const oneOf = (list: string[]) => (v: unknown) => isStr(v) && list.includes(v);
const isStrings = (v: unknown) => Array.isArray(v) && v.every(isStr);

export function parseState(raw: string): { state: AppState; repaired: boolean } {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new StateError('corrupt');
  }
  return normaliseState(data);
}

export function normaliseState(input: unknown): { state: AppState; repaired: boolean } {
  if (!isObj(input)) throw new StateError('corrupt');
  let data: Obj = input;
  let version = typeof data.schemaVersion === 'number' ? data.schemaVersion : 1;
  if (version > CURRENT_VERSION) throw new StateError('newer');
  while (version < CURRENT_VERSION) {
    const step = migrations[version];
    if (!step) throw new StateError('corrupt');
    data = step(data);
    version++;
  }

  let repaired = false;
  const flag = () => {
    repaired = true;
  };

  /** Fills invalid fields with defaults. */
  const fix = (item: Obj, fields: Record<string, [(v: unknown) => boolean, unknown]>): Obj => {
    const out = { ...item };
    for (const [name, [valid, fallback]] of Object.entries(fields)) {
      if (!valid(out[name])) {
        out[name] = fallback;
        flag();
      }
    }
    return out;
  };

  /** Keeps items that have all required fields; drops the rest. */
  const list = (value: unknown, required: Record<string, (v: unknown) => boolean>, fields: Record<string, [(v: unknown) => boolean, unknown]> = {}): any[] => {
    if (value === undefined) return [];
    if (!Array.isArray(value)) {
      flag();
      return [];
    }
    const out: Obj[] = [];
    for (const item of value) {
      if (!isObj(item) || !Object.entries(required).every(([k, valid]) => valid(item[k]))) {
        flag();
        continue;
      }
      out.push(fix(item, fields));
    }
    return out;
  };

  const record = (value: unknown, clean: (v: unknown) => unknown): Obj => {
    if (value === undefined) return {};
    if (!isObj(value)) {
      flag();
      return {};
    }
    const out: Obj = {};
    for (const [k, v] of Object.entries(value)) {
      const next = clean(v);
      if (next === undefined) flag();
      else out[k] = next;
    }
    return out;
  };

  const section = (value: unknown, defaults: object): any => {
    if (value === undefined) return { ...defaults };
    if (!isObj(value)) {
      flag();
      return { ...defaults };
    }
    const out: Obj = { ...defaults, ...value };
    for (const [k, d] of Object.entries(defaults)) {
      if (typeof out[k] !== typeof d) {
        out[k] = d;
        flag();
      }
    }
    return out;
  };

  const str = (fallback = ''): [(v: unknown) => boolean, unknown] => [isStr, fallback];
  const bool: [(v: unknown) => boolean, unknown] = [(v) => typeof v === 'boolean', false];
  const strings: [(v: unknown) => boolean, unknown] = [isStrings, []];

  const onboarded = data.onboarded === true;
  // A finished profile with a missing/invalid completion flag is not a new
  // install. Send it to Recovery instead of presenting onboarding over data.
  const hasSavedUserData =
    isObj(data.profile) ||
    isObj(data.household) ||
    ['lifePlan', 'habits', 'events', 'tasks', 'journal', 'reminders'].some((key) => Array.isArray(data[key]) && data[key].length > 0) ||
    ['completions', 'dayModes', 'priorities'].some((key) => isObj(data[key]) && Object.keys(data[key]).length > 0);
  if (!onboarded && hasSavedUserData) throw new StateError('corrupt');
  let profile: any = null;
  if (isObj(data.profile) && isStr(data.profile.name)) {
    profile = fix(data.profile, {
      memberId: str('self'),
      values: strings,
      workDays: [Array.isArray, [1, 2, 3, 4, 5]],
      ambitions: str(),
      familyResponsibilities: str(),
      fitnessGoals: str(),
      financialGoals: str(),
      educationGoals: str(),
      spiritualGoals: str(),
      reminderFrequency: [oneOf(['minimal', 'balanced', 'frequent']), 'balanced'],
      coachingStyle: [oneOf(['gentle', 'balanced', 'direct']), 'balanced'],
    });
  }
  let household: any = null;
  if (isObj(data.household)) {
    household = fix(data.household, { id: str('household'), name: str('Familien') });
    household.members = list(data.household.members, { id: isStr, name: isStr }, { role: [oneOf(['adult', 'child']), 'adult'], color: str('#455A49') });
  }
  // Onboarded data without a profile or household cannot be shown safely.
  if (onboarded && (!profile || !household)) throw new StateError('corrupt');

  const settings = section(data.settings, DEFAULT_SETTINGS);
  settings.dashboardSections = section(settings.dashboardSections, DEFAULT_SETTINGS.dashboardSections);
  settings.notifications = section(settings.notifications, DEFAULT_SETTINGS.notifications);
  settings.notifications.categories = section(settings.notifications.categories, DEFAULT_SETTINGS.notifications.categories);
  settings.prayer = section(settings.prayer, DEFAULT_SETTINGS.prayer);

  const categories = list(data.categories, { id: isStr, name: isStr, color: isStr });

  const state: AppState = {
    ...initialState(),
    ...(data as Partial<AppState>),
    schemaVersion: 1,
    onboarded,
    profile,
    household,
    lifePlan: list(data.lifePlan, { id: isStr, title: isStr }, { items: strings }),
    habits: list(
      data.habits,
      { id: isStr, title: isStr },
      { routine: [oneOf(['morning', 'day', 'evening', 'weekend', 'holiday']), 'morning'], days: [Array.isArray, []], archived: bool, createdAt: str(new Date(0).toISOString()) },
    ),
    completions: record(data.completions, (v) => (Array.isArray(v) ? v.filter(isDate) : undefined)),
    dayModes: record(data.dayModes, (v) => (oneOf(['rest', 'ill', 'vacation'])(v) ? v : undefined)),
    categories: categories.length ? categories : DEFAULT_CATEGORIES,
    events: list(
      data.events,
      { id: isStr, title: isStr, date: isDate },
      {
        categoryId: str('cat-appointment'),
        recurrence: [oneOf(['none', 'daily', 'weekly', 'monthly', 'yearly']), 'none'],
        visibility: [oneOf(['private', 'family']), 'private'],
        memberIds: strings,
        notes: str(),
        allDay: bool,
      },
    ),
    tasks: list(data.tasks, { id: isStr, title: isStr }, { done: bool }),
    priorities: record(data.priorities, (v) => (Array.isArray(v) ? v.filter((p) => isObj(p) && isStr(p.id) && isStr(p.text)) : undefined)),
    journal: list(
      data.journal,
      { id: isStr, date: isDate },
      { kind: str('entry'), title: str(), body: str(), tags: strings, photos: strings, createdAt: str(), updatedAt: str() },
    ),
    reminders: list(data.reminders, { id: isStr, title: isStr, time: isTime, date: isDate }, { repeat: [oneOf(['once', 'daily', 'weekdays', 'weekly']), 'once'], enabled: bool }),
    settings,
  };
  return { state, repaired };
}
