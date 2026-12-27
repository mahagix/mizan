import React, { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, AppState as RNAppState, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { initialState } from '@/lib/defaults';
import { parseState, StateError } from '@/lib/migrate';
import { resolveStoredState } from '@/lib/stateLoading';
import { createSaver } from '@/lib/persist';
import { STORAGE_KEY } from '@/lib/storageKeys';
import { Backup } from '@/lib/backup';
import { deleteAllPhotos, deletePhoto, findPhoto, keepPhoto, writePhoto } from '@/lib/photos';
import { newId } from '@/lib/date';
import { Plan, planNotifications } from '@/lib/notificationPlan';
import { createRunner, syncNotifications, SyncResult } from '@/lib/notificationSync';
import { deviceNotifications, getPermission, notificationsSupported, PermissionState } from '@/lib/notifications';
import type {
  AppSettings,
  AppState,
  CalendarEvent,
  CustomReminder,
  DateKey,
  DayMode,
  EventCategory,
  Habit,
  HouseholdMember,
  JournalEntry,
  LifePlanSection,
  Priority,
  Profile,
  Task,
} from '@/lib/types';

/** Copy of the data as it was at the last successful start. */
const LAST_GOOD_KEY = 'mizan.state.lastgood';
/** Copy of the data as it was before the latest restore. */
const PRE_RESTORE_KEY = 'mizan.state.prerestore';
/** Originals of damaged or repaired data are kept under this prefix. */
const DAMAGED_PREFIX = 'mizan.state.damaged.';

export type LoadProblem = { reason: 'read' | 'corrupt' | 'newer'; raw: string | null };

const keepOriginal = (raw: string) => AsyncStorage.setItem(`${DAMAGED_PREFIX}${Date.now()}`, raw);

export type SyncReport = SyncResult & { omitted: Plan['omitted']; permission: PermissionState };

type Recipe = (s: AppState) => AppState;

interface StoreValue {
  state: AppState;
  loaded: boolean;
  loadProblem: LoadProblem | null;
  retryLoad: () => void;
  /** True while the latest changes have not been written to the phone. */
  saveFailed: boolean;
  retrySave: () => void;
  /** Replace all data with a backup. The current data is copied first. */
  restore: (backup: Backup) => Promise<void>;
  /** Returns false if there is nothing to return to. */
  undoRestore: () => Promise<boolean>;
  /** Recovery: go back to the data from the last successful start. */
  restoreLastGood: () => Promise<boolean>;
  /** Increments after notifications are rescheduled, so views can re-read them. */
  scheduleVersion: number;
  resync: () => void;
  /** Outcome of the latest notification scheduling, or null before the first. */
  syncReport: SyncReport | null;

  completeOnboarding: (p: { profile: Profile; householdName: string; members: HouseholdMember[]; habits: Habit[]; lifePlan: LifePlanSection[] }) => void;
  updateProfile: (patch: Partial<Profile>) => void;
  setLifePlan: (s: LifePlanSection[]) => void;

  saveHabit: (h: Habit) => void;
  deleteHabit: (id: string) => void;
  toggleHabit: (id: string, day: DateKey) => void;
  setDayMode: (day: DateKey, mode: DayMode) => void;

  saveEvent: (e: CalendarEvent) => void;
  deleteEvent: (id: string) => void;
  addCategory: (name: string, color: string) => void;
  deleteCategory: (id: string) => void;

  addTask: (title: string, dueDate?: DateKey) => void;
  toggleTask: (id: string) => void;
  deleteTask: (id: string) => void;

  setPriorities: (day: DateKey, list: Priority[]) => void;

  saveJournal: (e: JournalEntry) => void;
  deleteJournal: (id: string) => void;

  saveReminder: (r: CustomReminder) => void;
  deleteReminder: (id: string) => void;

  saveMember: (m: HouseholdMember) => void;
  removeMember: (id: string) => void;
  renameHousehold: (name: string) => void;

  updateSettings: (recipe: (s: AppSettings) => AppSettings) => void;
  resetAll: () => Promise<void>;
}

const StoreContext = createContext<StoreValue | null>(null);

const upsert = <T extends { id: string }>(list: T[], item: T): T[] =>
  list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item];

export function AppStoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(initialState);
  const [loaded, setLoaded] = useState(false);
  const [loadProblem, setLoadProblem] = useState<LoadProblem | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [scheduleVersion, setScheduleVersion] = useState(0);
  const [syncReport, setSyncReport] = useState<SyncReport | null>(null);
  const syncWarned = useRef(false);
  const stateRef = useRef(state);
  stateRef.current = state;
  const loadedRef = useRef(loaded);
  loadedRef.current = loaded;
  /** Photos to remove once a save without them has succeeded. */
  const discarded = useRef(new Set<string>());
  const warned = useRef(false);

  const [saver] = useState(() =>
    createSaver<AppState>({
      write: (s) => AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(s)),
      onStatus: (ok) => {
        setSaveFailed(!ok);
        if (ok) warned.current = false;
        else if (!warned.current) {
          warned.current = true;
          // An alert is visible even when an editor is open on top.
          if (Platform.OS !== 'web') Alert.alert('Ændringer er ikke gemt', 'MIZAN kunne ikke gemme på telefonen. Luk ikke appen. Frigør eventuelt lagerplads — appen prøver igen automatisk.');
        }
      },
      onSaved: (saved) => {
        const used = new Set([...saved.journal, ...stateRef.current.journal].flatMap((e) => e.photos));
        discarded.current.forEach((ref) => {
          if (!used.has(ref)) deletePhoto(ref);
        });
        discarded.current.clear();
      },
    }),
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      let raw: string | null = null;
      try {
        const primaryRaw = await AsyncStorage.getItem(STORAGE_KEY);
        const lastGoodRaw = primaryRaw === null ? await AsyncStorage.getItem(LAST_GOOD_KEY) : null;
        raw = primaryRaw ?? lastGoodRaw;
        const result = resolveStoredState(primaryRaw, lastGoodRaw);
        if (result) {
          raw = result.raw;
          // A missing primary key with a valid last-good copy is an interrupted
          // or cleared storage condition, not a new user. Restore before loading
          // the UI so the empty initial state can never overwrite that copy.
          if (result.source === 'last-good') await AsyncStorage.setItem(STORAGE_KEY, result.raw);
          // Never save over repaired data before the original is copied.
          if (result.repaired) await keepOriginal(raw);
          else if (result.state.onboarded) await AsyncStorage.setItem(LAST_GOOD_KEY, raw).catch(() => undefined);
        }
        if (cancelled) return;
        setState(result?.state ?? initialState());
        setLoadProblem(null);
        setLoaded(true);
      } catch (e) {
        if (!cancelled) setLoadProblem({ reason: e instanceof StateError ? e.reason : 'read', raw });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [loadAttempt]);

  // Persist. Never log content: it may contain private data.
  useEffect(() => {
    if (loaded) saver.schedule(state);
  }, [state, loaded, saver]);

  // Move photos saved by the first version out of the temporary cache.
  useEffect(() => {
    if (!loaded || Platform.OS === 'web') return;
    (async () => {
      const moved = new Map<string, string>();
      for (const ref of stateRef.current.journal.flatMap((e) => e.photos)) {
        if (ref.startsWith('journal-photos/')) continue;
        const file = findPhoto(ref);
        if (!file) continue;
        try {
          moved.set(ref, await keepPhoto(file));
        } catch {
          // Keep the old reference and try again next start.
        }
      }
      if (moved.size) setState((s) => ({ ...s, journal: s.journal.map((e) => ({ ...e, photos: e.photos.map((p) => moved.get(p) ?? p) })) }));
    })();
  }, [loaded]);

  const replaceAll = useCallback(
    async (next: AppState) => {
      await saver.cancel();
      try {
        await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch (e) {
        if (loadedRef.current) saver.schedule(stateRef.current);
        throw e;
      }
      discarded.current.clear();
      setSaveFailed(false);
      setState(next);
      setLoadProblem(null);
      setLoaded(true);
    },
    [saver],
  );

  // One scheduling run at a time, always from the newest state.
  const [resync] = useState(() =>
    createRunner(async () => {
      // Never touch the schedule before the stored data has been read.
      if (!notificationsSupported || !loadedRef.current) return;
      const permission = await getPermission();
      const plan = planNotifications(stateRef.current);
      const result = await syncNotifications(plan.items, deviceNotifications, permission === 'granted');
      setSyncReport({ ...result, omitted: plan.omitted, permission });
      setScheduleVersion((v) => v + 1);
      const bad = result.error || result.failed > 0;
      if (bad && !syncWarned.current) Alert.alert('Påmindelser', 'Nogle påmindelser kunne ikke opdateres. Se Notifikationer under Mit liv.');
      syncWarned.current = bad;
    }),
  );

  useEffect(() => {
    if (!loaded) return;
    const t = setTimeout(() => void resync(), 800);
    return () => clearTimeout(t);
  }, [state, loaded, resync]);

  // Save and reschedule at once when leaving; retry both on return.
  useEffect(() => {
    const sub = RNAppState.addEventListener('change', () => {
      void saver.flush();
      void resync();
    });
    return () => sub.remove();
  }, [saver, resync]);

  const update = useCallback((recipe: Recipe) => setState((s) => recipe(s)), []);

  const value = useMemo<StoreValue>(
    () => ({
      state,
      loaded,
      loadProblem,
      retryLoad: () => setLoadAttempt((a) => a + 1),
      saveFailed,
      retrySave: () => void saver.flush(),

      restore: async (backup) => {
        // Abort if the current data cannot be copied first.
        const current = loadedRef.current ? JSON.stringify(stateRef.current) : await AsyncStorage.getItem(STORAGE_KEY);
        if (current !== null) {
          if (loadedRef.current) await AsyncStorage.setItem(PRE_RESTORE_KEY, current);
          else await keepOriginal(current);
        }
        for (const [ref, content] of Object.entries(backup.photos)) await writePhoto(ref, content);
        // The lock is a setting of this phone, not of the backup.
        const biometricLock = loadedRef.current && stateRef.current.settings.biometricLock;
        await replaceAll({ ...backup.state, settings: { ...backup.state.settings, biometricLock } });
      },
      undoRestore: async () => {
        const previous = await AsyncStorage.getItem(PRE_RESTORE_KEY);
        if (!previous) return false;
        const { state: next } = parseState(previous);
        await AsyncStorage.setItem(PRE_RESTORE_KEY, JSON.stringify(stateRef.current));
        // Undo must never switch the lock off (or on) behind the owner's back.
        const { biometricLock } = stateRef.current.settings;
        await replaceAll({ ...next, settings: { ...next.settings, biometricLock } });
        return true;
      },
      restoreLastGood: async () => {
        const good = await AsyncStorage.getItem(LAST_GOOD_KEY);
        if (!good) return false;
        const { state: next } = parseState(good);
        const current = await AsyncStorage.getItem(STORAGE_KEY);
        if (current !== null) await keepOriginal(current);
        await replaceAll(next);
        return true;
      },
      scheduleVersion,
      resync: () => void resync(),
      syncReport,

      completeOnboarding: ({ profile, householdName, members, habits, lifePlan }) =>
        update((s) => ({
          ...s,
          onboarded: true,
          profile,
          household: { id: newId(), name: householdName, members },
          habits,
          lifePlan,
        })),
      updateProfile: (patch) => update((s) => (s.profile ? { ...s, profile: { ...s.profile, ...patch } } : s)),
      setLifePlan: (lifePlan) => update((s) => ({ ...s, lifePlan })),

      saveHabit: (h) => update((s) => ({ ...s, habits: upsert(s.habits, h) })),
      deleteHabit: (id) =>
        update((s) => {
          const completions = { ...s.completions };
          delete completions[id];
          return { ...s, habits: s.habits.filter((h) => h.id !== id), completions };
        }),
      toggleHabit: (id, day) =>
        update((s) => {
          const cur = s.completions[id] ?? [];
          const next = cur.includes(day) ? cur.filter((d) => d !== day) : [...cur, day];
          return { ...s, completions: { ...s.completions, [id]: next } };
        }),
      setDayMode: (day, mode) =>
        update((s) => {
          const dayModes = { ...s.dayModes };
          if (mode === 'normal') delete dayModes[day];
          else dayModes[day] = mode;
          return { ...s, dayModes };
        }),

      saveEvent: (e) => update((s) => ({ ...s, events: upsert(s.events, e) })),
      deleteEvent: (id) => update((s) => ({ ...s, events: s.events.filter((e) => e.id !== id) })),
      addCategory: (name, color) =>
        update((s) => ({ ...s, categories: [...s.categories, { id: newId(), name, color, builtIn: false } as EventCategory] })),
      deleteCategory: (id) =>
        update((s) => ({
          ...s,
          categories: s.categories.filter((c) => c.id !== id || c.builtIn),
          events: s.events.map((e) => (e.categoryId === id ? { ...e, categoryId: 'cat-appointment' } : e)),
        })),

      addTask: (title, dueDate) =>
        update((s) => ({
          ...s,
          tasks: [{ id: newId(), title, dueDate, done: false, createdAt: new Date().toISOString() } as Task, ...s.tasks],
        })),
      toggleTask: (id) =>
        update((s) => ({
          ...s,
          tasks: s.tasks.map((t) =>
            t.id === id ? { ...t, done: !t.done, completedAt: !t.done ? new Date().toISOString() : undefined } : t,
          ),
        })),
      deleteTask: (id) => update((s) => ({ ...s, tasks: s.tasks.filter((t) => t.id !== id) })),

      setPriorities: (day, list) => update((s) => ({ ...s, priorities: { ...s.priorities, [day]: list.slice(0, 3) } })),

      saveJournal: (e) => {
        const old = stateRef.current.journal.find((x) => x.id === e.id);
        old?.photos.filter((p) => !e.photos.includes(p)).forEach((p) => discarded.current.add(p));
        update((s) => ({ ...s, journal: upsert(s.journal, e) }));
      },
      deleteJournal: (id) => {
        stateRef.current.journal.find((x) => x.id === id)?.photos.forEach((p) => discarded.current.add(p));
        update((s) => ({ ...s, journal: s.journal.filter((e) => e.id !== id) }));
      },

      saveReminder: (r) => update((s) => ({ ...s, reminders: upsert(s.reminders, r) })),
      deleteReminder: (id) => update((s) => ({ ...s, reminders: s.reminders.filter((r) => r.id !== id) })),

      saveMember: (m) =>
        update((s) =>
          s.household ? { ...s, household: { ...s.household, members: upsert(s.household.members, m) } } : s,
        ),
      removeMember: (id) =>
        update((s) => {
          if (!s.household || s.profile?.memberId === id) return s;
          return {
            ...s,
            household: {
              ...s.household,
              // Children managed by the removed adult are handed to the device owner.
              members: s.household.members
                .filter((m) => m.id !== id)
                .map((m) => (m.managedBy === id ? { ...m, managedBy: s.profile?.memberId } : m)),
            },
            events: s.events.map((e) => ({ ...e, memberIds: e.memberIds.filter((x) => x !== id) })),
          };
        }),
      renameHousehold: (name) => update((s) => (s.household ? { ...s, household: { ...s.household, name } } : s)),

      updateSettings: (recipe) => update((s) => ({ ...s, settings: recipe(s.settings) })),
      resetAll: async () => {
        await saver.cancel();
        const keys = await AsyncStorage.getAllKeys();
        await AsyncStorage.multiRemove(keys.filter((k) => k.startsWith('mizan.')));
        deleteAllPhotos();
        discarded.current.clear();
        setState(initialState());
      },
    }),
    [state, loaded, loadProblem, saveFailed, scheduleVersion, syncReport, update, saver, resync, replaceAll],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used within AppStoreProvider');
  return ctx;
}
