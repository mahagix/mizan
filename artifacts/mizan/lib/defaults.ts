import { newId } from './date';
import type {
  AppSettings,
  AppState,
  EventCategory,
  Habit,
  LifePlanSection,
  Profile,
  RoutineSlot,
} from './types';

export const MEMBER_COLORS = ['#455A49', '#B7A58A', '#728B70', '#8A6E5A', '#5B7086', '#9A7A93'];

export const DEFAULT_CATEGORIES: EventCategory[] = [
  { id: 'cat-appointment', name: 'Aftale', color: '#455A49', builtIn: true },
  { id: 'cat-work', name: 'Arbejde', color: '#5B7086', builtIn: true },
  { id: 'cat-task', name: 'Opgave', color: '#728B70', builtIn: true },
  { id: 'cat-family', name: 'Familie', color: '#B7A58A', builtIn: true },
  { id: 'cat-birthday', name: 'Fødselsdag', color: '#C08A6B', builtIn: true },
  { id: 'cat-holiday', name: 'Helligdag', color: '#8A6E5A', builtIn: true },
  { id: 'cat-deadline', name: 'Deadline', color: '#A24B3F', builtIn: true },
  { id: 'cat-training', name: 'Træning', color: '#4F7B74', builtIn: true },
  { id: 'cat-education', name: 'Uddannelse', color: '#6C6A9A', builtIn: true },
];

export const HABIT_TEMPLATES: { title: string; routine: RoutineSlot }[] = [
  { title: 'Stå op til tiden', routine: 'morning' },
  { title: 'Red sengen', routine: 'morning' },
  { title: 'Børst tænder', routine: 'morning' },
  { title: 'Personlig hygiejne', routine: 'morning' },
  { title: 'Drik vand', routine: 'day' },
  { title: 'Bed til tiden', routine: 'day' },
  { title: 'Læs Koranen', routine: 'morning' },
  { title: 'Gennemgå dagens prioriteter', routine: 'morning' },
  { title: 'Træning', routine: 'day' },
  { title: 'Kvalitetstid med familien', routine: 'evening' },
  { title: 'Læs i en bog', routine: 'evening' },
  { title: 'Forbered tøj til i morgen', routine: 'evening' },
  { title: 'Skriv i dagbogen', routine: 'evening' },
  { title: 'Gennemgå morgendagens kalender', routine: 'evening' },
  { title: 'Gå i seng til tiden', routine: 'evening' },
];

export const VALUE_SUGGESTIONS = [
  'Tro', 'Familie', 'Ærlighed', 'Disciplin', 'Taknemmelighed', 'Tålmodighed',
  'Ansvar', 'Sundhed', 'Viden', 'Generøsitet', 'Ydmyghed', 'Balance',
];

export const DEFAULT_SETTINGS: AppSettings = {
  dashboardSections: {
    quote: true,
    priorities: true,
    agenda: true,
    routine: true,
    prayer: true,
    reminders: true,
    journal: true,
    tasks: true,
    family: true,
  },
  notifications: {
    enabled: false,
    categories: { morning: true, habits: true, calendar: true, evening: true, weeklyReview: true, custom: true },
    quietStart: '22:30',
    quietEnd: '06:00',
    morningTime: '07:00',
    eveningTime: '21:00',
    weeklyReviewDay: 7,
    weeklyReviewTime: '19:00',
    hideContent: false,
  },
  biometricLock: false,
  prayer: { city: 'København', latitude: 55.6761, longitude: 12.5683, method: 'MWL', asr: 'standard' },
};

export function initialState(): AppState {
  return {
    schemaVersion: 1,
    onboarded: false,
    profile: null,
    household: null,
    lifePlan: [],
    habits: [],
    completions: {},
    dayModes: {},
    categories: DEFAULT_CATEGORIES,
    events: [],
    tasks: [],
    priorities: {},
    journal: [],
    reminders: [],
    settings: DEFAULT_SETTINGS,
  };
}

export function habitsFromTemplates(titles: string[], now = new Date()): Habit[] {
  return HABIT_TEMPLATES.filter((t) => titles.includes(t.title)).map((t) => ({
    id: newId(),
    title: t.title,
    routine: t.routine,
    days: [],
    archived: false,
    createdAt: now.toISOString(),
  }));
}

const lines = (s: string) =>
  s
    .split(/\n|;/)
    .map((x) => x.trim())
    .filter(Boolean);

/** Build an initial, fully editable life plan from the user's own answers only. */
export function generateLifePlan(p: Profile): LifePlanSection[] {
  const sections: LifePlanSection[] = [];
  const add = (title: string, items: string[]) => {
    if (items.length) sections.push({ id: newId(), title, items });
  };
  add('Mine værdier', p.values);
  add('Langsigtede ambitioner', lines(p.ambitions));
  add('Åndelige mål', lines(p.spiritualGoals));
  add('Familie og ansvar', lines(p.familyResponsibilities));
  add('Krop og sundhed', lines(p.fitnessGoals));
  add('Økonomi', lines(p.financialGoals));
  add('Uddannelse og karriere', lines(p.educationGoals));
  const rhythm: string[] = [];
  if (p.wakeTime) rhythm.push(`Stå op kl. ${p.wakeTime}`);
  if (p.sleepTime) rhythm.push(`Gå i seng kl. ${p.sleepTime}`);
  if (p.workStart && p.workEnd) rhythm.push(`Arbejde kl. ${p.workStart}–${p.workEnd}`);
  add('Dagsrytme', rhythm);
  return sections;
}
