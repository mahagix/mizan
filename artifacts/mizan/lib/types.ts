/**
 * MIZAN Phase 1 data model (local mode).
 * Mirrors the planned Supabase schema in supabase/schema.sql so the local
 * store can later be synchronised without reshaping data.
 */

export type ID = string;
/** Local calendar date key, YYYY-MM-DD (Europe/Copenhagen wall time). */
export type DateKey = string;
/** Time of day, HH:mm (24h). */
export type TimeHM = string;

export type MemberRole = 'adult' | 'child';

export interface HouseholdMember {
  id: ID;
  name: string;
  role: MemberRole;
  /** For child profiles: the adult managing the profile. Children have no account. */
  managedBy?: ID;
  birthDate?: DateKey;
  color: string;
}

export interface Household {
  id: ID;
  name: string;
  members: HouseholdMember[];
}

export type ReminderFrequency = 'minimal' | 'balanced' | 'frequent';
export type CoachingStyle = 'gentle' | 'balanced' | 'direct';

export interface Profile {
  /** The household member that represents this device user. */
  memberId: ID;
  name: string;
  values: string[];
  ambitions: string;
  workStart?: TimeHM;
  workEnd?: TimeHM;
  workDays: number[]; // 1=Mon ... 7=Sun
  wakeTime?: TimeHM;
  sleepTime?: TimeHM;
  familyResponsibilities: string;
  fitnessGoals: string;
  financialGoals: string;
  educationGoals: string;
  spiritualGoals: string;
  reminderFrequency: ReminderFrequency;
  coachingStyle: CoachingStyle;
  createdAt: string;
}

export interface LifePlanSection {
  id: ID;
  title: string;
  items: string[];
}

export type RoutineSlot = 'morning' | 'day' | 'evening' | 'weekend' | 'holiday';

export interface Habit {
  id: ID;
  title: string;
  routine: RoutineSlot;
  /** ISO weekdays the habit is due (1=Mon..7=Sun). Empty = every day. */
  days: number[];
  reminderTime?: TimeHM;
  archived: boolean;
  createdAt: string;
}

/** Days where habits pause without counting as missed. */
export type DayMode = 'normal' | 'rest' | 'ill' | 'vacation';

export type Recurrence = 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly';
export type Visibility = 'private' | 'family';

export interface EventCategory {
  id: ID;
  name: string;
  color: string;
  builtIn: boolean;
}

export interface CalendarEvent {
  id: ID;
  title: string;
  categoryId: ID;
  /** Local date + time of first occurrence. */
  date: DateKey;
  allDay: boolean;
  start?: TimeHM;
  end?: TimeHM;
  recurrence: Recurrence;
  /** Minutes before start to remind. undefined = no reminder. */
  reminderMinutes?: number;
  visibility: Visibility;
  /** Household members involved (for family events). */
  memberIds: ID[];
  notes: string;
  ownerId: ID;
  createdAt: string;
}

export interface Task {
  id: ID;
  title: string;
  dueDate?: DateKey;
  done: boolean;
  createdAt: string;
  completedAt?: string;
}

export interface Priority {
  id: ID;
  text: string;
  done: boolean;
}

export type JournalKind =
  | 'entry'
  | 'intention'
  | 'reflection'
  | 'gratitude'
  | 'lesson'
  | 'decision'
  | 'achievement';

export interface JournalEntry {
  id: ID;
  date: DateKey;
  kind: JournalKind;
  title: string;
  body: string;
  tags: string[];
  photos: string[];
  createdAt: string;
  updatedAt: string;
}

export type ReminderRepeat = 'once' | 'daily' | 'weekdays' | 'weekly';
export type NotificationCategory =
  | 'morning'
  | 'habits'
  | 'calendar'
  | 'evening'
  | 'weeklyReview'
  | 'custom';

export interface CustomReminder {
  id: ID;
  title: string;
  time: TimeHM;
  repeat: ReminderRepeat;
  /** For once: the date. For weekly: the weekday derived from this date. */
  date: DateKey;
  enabled: boolean;
  createdAt: string;
}

export interface NotificationSettings {
  enabled: boolean;
  categories: Record<NotificationCategory, boolean>;
  quietStart: TimeHM;
  quietEnd: TimeHM;
  morningTime: TimeHM;
  eveningTime: TimeHM;
  weeklyReviewDay: number; // 1..7
  weeklyReviewTime: TimeHM;
  /** Show only a neutral text on the lock screen. */
  hideContent: boolean;
}

export type DashboardSection =
  | 'quote'
  | 'priorities'
  | 'agenda'
  | 'routine'
  | 'prayer'
  | 'reminders'
  | 'journal'
  | 'tasks'
  | 'family';

export interface PrayerSettings {
  city: string;
  latitude: number;
  longitude: number;
  method: 'MWL' | 'ISNA' | 'Egypt' | 'Makkah' | 'Karachi';
  asr: 'standard' | 'hanafi';
}

export interface AppSettings {
  dashboardSections: Record<DashboardSection, boolean>;
  notifications: NotificationSettings;
  biometricLock: boolean;
  prayer: PrayerSettings;
}

export interface AppState {
  schemaVersion: 1;
  onboarded: boolean;
  profile: Profile | null;
  household: Household | null;
  lifePlan: LifePlanSection[];
  habits: Habit[];
  /** habitId -> completed date keys */
  completions: Record<ID, DateKey[]>;
  dayModes: Record<DateKey, DayMode>;
  categories: EventCategory[];
  events: CalendarEvent[];
  tasks: Task[];
  priorities: Record<DateKey, Priority[]>;
  journal: JournalEntry[];
  reminders: CustomReminder[];
  settings: AppSettings;
}
