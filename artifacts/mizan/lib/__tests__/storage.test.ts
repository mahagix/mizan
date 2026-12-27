import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { isManagedPhoto, parseBackup, serialiseBackup } from '../backup';
import { DEFAULT_CATEGORIES, initialState } from '../defaults';
import { parseState, StateError } from '../migrate';
import { createSaver } from '../persist';
import { resolveStoredState } from '../stateLoading';
import { planNotifications } from '../notificationPlan';
import type { AppState } from '../types';

/** Data exactly as the first version of the app stores it. */
function stored(): AppState {
  // Cloned so tests can damage it without touching the shared defaults.
  return structuredClone<AppState>({
    ...initialState(),
    onboarded: true,
    profile: {
      memberId: 'm1', name: 'Test', values: ['Tro'], ambitions: '', workDays: [1], familyResponsibilities: '', fitnessGoals: '',
      financialGoals: '', educationGoals: '', spiritualGoals: '', reminderFrequency: 'balanced', coachingStyle: 'gentle', createdAt: '2026-12-01T00:00:00Z',
    },
    household: { id: 'h', name: 'Familien', members: [{ id: 'm1', name: 'Test', role: 'adult', color: '#455A49' }] },
    habits: [{ id: 'a', title: 'Læs', routine: 'morning', days: [], archived: false, createdAt: '2026-12-01T00:00:00Z' }],
    completions: { a: ['2026-12-02'] },
    events: [{ id: 'e', title: 'Møde', categoryId: DEFAULT_CATEGORIES[0].id, date: '2026-12-03', allDay: true, recurrence: 'none', visibility: 'private', memberIds: [], notes: '', ownerId: 'm1', createdAt: '' }],
    journal: [{ id: 'j', date: '2026-12-02', kind: 'entry', title: '', body: 'Privat', tags: [], photos: ['journal-photos/abc.jpg'], createdAt: '', updatedAt: '' }],
  });
}

const reason = (fn: () => unknown) => {
  try {
    fn();
  } catch (e) {
    return (e as StateError).reason;
  }
  return null;
};

describe('stored data', () => {
  it('loads existing data unchanged', () => {
    const s = stored();
    const result = parseState(JSON.stringify(s));
    expect(result.repaired).toBe(false);
    expect(result.state).toEqual(JSON.parse(JSON.stringify(s)));
  });
  it('fills fields that older data does not have', () => {
    const s: any = stored();
    delete s.reminders;
    delete s.settings.prayer;
    const result = parseState(JSON.stringify(s));
    expect(result.repaired).toBe(false);
    expect(result.state.reminders).toEqual([]);
    expect(result.state.settings.prayer.city).toBe('København');
  });
  it('repairs damaged items, keeps the good ones and reports it', () => {
    const s: any = stored();
    s.habits.push(null, { title: 'uden id' });
    s.tasks = null;
    s.completions.b = 'forkert';
    const result = parseState(JSON.stringify(s));
    expect(result.repaired).toBe(true);
    expect(result.state.habits.map((h) => h.id)).toEqual(['a']);
    expect(result.state.tasks).toEqual([]);
    expect(result.state.journal).toHaveLength(1);
  });
  it('refuses data that cannot be trusted, without converting it', () => {
    expect(reason(() => parseState('{"half'))).toBe('corrupt');
    expect(reason(() => parseState('null'))).toBe('corrupt');
    expect(reason(() => parseState(JSON.stringify({ ...stored(), profile: null })))).toBe('corrupt');
    expect(reason(() => parseState(JSON.stringify({ ...stored(), schemaVersion: 2 })))).toBe('newer');
  });
  it('recovers an onboarded profile from last-good data when the primary key is missing', () => {
    const s = stored();
    const recovered = resolveStoredState(null, JSON.stringify(s));
    expect(recovered?.source).toBe('last-good');
    expect(recovered?.state).toEqual(JSON.parse(JSON.stringify(s)));
    expect(recovered?.state.journal[0].photos).toEqual(['journal-photos/abc.jpg']);
    expect(recovered?.state.events).toEqual(s.events);
    expect(recovered?.state.habits).toEqual(s.habits);
  });
  it('keeps a genuinely new install eligible for onboarding', () => {
    expect(resolveStoredState(null, null)).toBeNull();
  });
  it('routes a finished profile with a missing completion flag to Recovery, not onboarding', () => {
    const s: any = stored();
    delete s.onboarded;
    expect(reason(() => resolveStoredState(JSON.stringify(s), null))).toBe('corrupt');
  });
  it('does not show onboarding over saved entries when the completion flag is invalid', () => {
    const s: any = { ...initialState(), journal: stored().journal };
    s.onboarded = 'true';
    expect(reason(() => resolveStoredState(JSON.stringify(s), null))).toBe('corrupt');
  });
  it('does not hide a corrupt primary state by silently falling back to last-good', () => {
    expect(reason(() => resolveStoredState('{"half', JSON.stringify(stored())))).toBe('corrupt');
  });
});

describe('backup', () => {
  it('survives a round trip with photos', () => {
    const text = serialiseBackup(stored(), { 'journal-photos/abc.jpg': 'aGVq' });
    const b = parseBackup(text);
    expect(b.state.journal[0].body).toBe('Privat');
    expect(b.state.completions).toEqual({ a: ['2026-12-02'] });
    expect(b.photos).toEqual({ 'journal-photos/abc.jpg': 'aGVq' });
    expect(b.exportedAt).not.toBeNull();
  });
  it('preserves duplicate reminder records in a restored backup but plans one stable notification', () => {
    const s = stored();
    s.settings.notifications.enabled = true;
    s.reminders = [
      { id: 'same-id', title: 'Morgen', time: '07:00', repeat: 'daily', date: '2026-12-15', enabled: true, createdAt: '' },
      { id: 'same-id', title: 'Morgen (kopi)', time: '07:00', repeat: 'daily', date: '2026-12-15', enabled: true, createdAt: '' },
    ];
    const restored = parseBackup(serialiseBackup(s, {})).state;
    const plan = planNotifications(restored, new Date(2026, 11, 15, 8, 0));
    expect(restored.reminders).toHaveLength(2);
    expect(plan.items.filter((item) => item.id === 'mizan:rem:same-id')).toHaveLength(1);
  });
  it('accepts the plain export from the first version', () => {
    expect(parseBackup(JSON.stringify(stored(), null, 2)).state.profile?.name).toBe('Test');
  });
  it('rejects other files', () => {
    for (const text of ['hej', '{}', '{"app":"mizan","format":1}', JSON.stringify({ ...initialState() })]) expect(reason(() => parseBackup(text))).toBe('corrupt');
    expect(reason(() => parseBackup('{"app":"mizan","format":2}'))).toBe('newer');
  });
  it('never writes photos outside the photo folder', () => {
    expect(isManagedPhoto('journal-photos/../../x')).toBe(false);
    expect(parseBackup(serialiseBackup(stored(), { '../evil': 'x', 'journal-photos/a/b.jpg': 'x' })).photos).toEqual({});
  });
});

describe('saver', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('writes only the newest value after the delay', async () => {
    const write = vi.fn(async (_: number) => {});
    const saver = createSaver({ write, onStatus: () => {} });
    saver.schedule(1);
    saver.schedule(2);
    await vi.advanceTimersByTimeAsync(300);
    expect(write.mock.calls).toEqual([[2]]);
  });
  it('flushes at once', async () => {
    const write = vi.fn(async (_: number) => {});
    const saver = createSaver({ write, onStatus: () => {} });
    saver.schedule(1);
    expect(await saver.flush()).toBe(true);
    expect(write).toHaveBeenCalledWith(1);
  });
  it('reports a failure and retries until it succeeds', async () => {
    const write = vi.fn(async (_: number) => {}).mockRejectedValueOnce(new Error('full'));
    const status: boolean[] = [];
    const saver = createSaver({ write, onStatus: (ok) => status.push(ok) });
    saver.schedule(1);
    await vi.advanceTimersByTimeAsync(2300);
    expect(write.mock.calls).toEqual([[1], [1]]);
    expect(status).toEqual([false, true]);
  });
  it('drops pending work when cancelled', async () => {
    const write = vi.fn(async (_: number) => {});
    const saver = createSaver({ write, onStatus: () => {} });
    saver.schedule(1);
    await saver.cancel();
    await vi.advanceTimersByTimeAsync(1000);
    expect(write).not.toHaveBeenCalled();
  });
});
