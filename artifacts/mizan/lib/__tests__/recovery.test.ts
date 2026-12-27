import { describe, expect, it, vi } from 'vitest';
import type { AuthResult } from '../authenticate';
import { initialState } from '../defaults';
import { emergencyExport } from '../emergencyExport';
import { createdDay, isDue } from '../habits';
import type { Habit } from '../types';

const stored = (biometricLock: boolean) => {
  const s = initialState();
  return JSON.stringify({ ...s, settings: { ...s.settings, biometricLock } });
};
const deps = (raw: string | null, auth: AuthResult = 'success') => ({
  read: async () => raw,
  authenticate: vi.fn(async () => auth),
  shareBackup: vi.fn(async () => {}),
  shareRaw: vi.fn(async (_: string) => {}),
});

describe('export after a crash', () => {
  it('shares a full backup, without a prompt when the lock is off', async () => {
    const d = deps(stored(false));
    expect(await emergencyExport(d)).toBe('shared');
    expect(d.shareBackup).toHaveBeenCalled();
    expect(d.authenticate).not.toHaveBeenCalled();
  });
  it('shares nothing if authentication fails with the lock on', async () => {
    for (const result of ['cancelled', 'failed'] as const) {
      const d = deps(stored(true), result);
      expect(await emergencyExport(d)).toBe('denied');
      expect(d.shareBackup).not.toHaveBeenCalled();
      expect(d.shareRaw).not.toHaveBeenCalled();
    }
  });
  it('saves unreadable data as it is, after authentication', async () => {
    const d = deps('{broken');
    expect(await emergencyExport(d)).toBe('shared');
    expect(d.authenticate).toHaveBeenCalled();
    expect(d.shareRaw).toHaveBeenCalledWith('{broken');
  });
  it('falls back to text if the full backup cannot be made', async () => {
    const d = deps(stored(false));
    d.shareBackup.mockRejectedValue(new Error('x'));
    expect(await emergencyExport(d)).toBe('shared');
    expect(d.shareRaw).toHaveBeenCalled();
  });
  it('reports when there is nothing to save or sharing fails', async () => {
    expect(await emergencyExport(deps(null))).toBe('empty');
    const d = deps('{broken');
    d.shareRaw.mockRejectedValue(new Error('x'));
    expect(await emergencyExport(d)).toBe('failed');
  });
});

describe('habit creation date', () => {
  // 00:30 on 15 December in Copenhagen is still 14 December in UTC.
  const h: Habit = { id: 'h', title: 'T', routine: 'morning', days: [], archived: false, createdAt: new Date(2026, 11, 15, 0, 30).toISOString() };
  it('uses the local day', () => {
    expect(h.createdAt.startsWith('2026-12-14')).toBe(true);
    expect(createdDay(h)).toBe('2026-12-15');
    expect(isDue(h, '2026-12-14')).toBe(false);
    expect(isDue(h, '2026-12-15')).toBe(true);
  });
});
