import { describe, expect, it, vi } from 'vitest';
import { changeLockSetting, initialLock, LockEvent, lockReducer, LockState, Phase } from '../appLock';
import { AuthResult, createAuthenticator } from '../authenticate';

const run = (s: LockState, ...events: LockEvent[]) => events.reduce(lockReducer, s);
const phase = (p: Phase, now: number, lockEnabled = true): LockEvent => ({ type: 'phase', phase: p, now, lockEnabled });
const open = run(initialLock('active'), { type: 'unlocked' });

describe('lock rules', () => {
  it('starts locked with one automatic prompt', () => {
    const s = initialLock('active');
    expect(s).toMatchObject({ unlocked: false, promptDue: true });
    expect(run(s, { type: 'promptStarted' }).promptDue).toBe(false);
  });
  it('does not prompt again by itself after a cancel', () => {
    // Face ID makes the app inactive and then active again.
    const s = run(initialLock('active'), { type: 'promptStarted' }, phase('inactive', 1), phase('active', 2));
    expect(s).toMatchObject({ unlocked: false, promptDue: false });
  });
  it('prompts once more after leaving the app while locked', () => {
    const s = run(initialLock('active'), { type: 'promptStarted' }, phase('background', 0), phase('active', 5_000));
    expect(s).toMatchObject({ unlocked: false, promptDue: true });
  });
  it('stays open up to one minute in the background and locks after', () => {
    expect(run(open, phase('background', 0), phase('active', 60_000)).unlocked).toBe(true);
    expect(run(open, phase('background', 0), phase('active', 60_001))).toMatchObject({ unlocked: false, promptDue: true });
  });
  it('counts from the first time the app left', () => {
    const s = run(open, phase('background', 0), phase('inactive', 50_000), phase('background', 55_000), phase('active', 70_000));
    expect(s.unlocked).toBe(false);
  });
  it('locks if the clock was moved backwards', () => {
    expect(run(open, phase('background', 100_000), phase('active', 0)).unlocked).toBe(false);
  });
  it('ignores short interruptions', () => {
    expect(run(open, phase('inactive', 0), phase('active', 600_000)).unlocked).toBe(true);
  });
  it('never locks while the lock is off', () => {
    const s = run(initialLock('active'), { type: 'lockOff' }, phase('background', 0, false), phase('active', 999_999, false));
    expect(s.unlocked).toBe(true);
  });
});

describe('authentication', () => {
  it('opens only one prompt at a time', async () => {
    let finish!: (r: { success: boolean }) => void;
    const prompt = vi.fn(() => new Promise<{ success: boolean }>((r) => (finish = r)));
    const auth = createAuthenticator(prompt);
    const a = auth('x');
    const b = auth('y');
    await Promise.resolve();
    finish({ success: true });
    expect(await Promise.all([a, b])).toEqual(['success', 'success']);
    expect(prompt).toHaveBeenCalledTimes(1);
    const c = auth('z');
    await Promise.resolve();
    finish({ success: false });
    expect(await c).toBe('failed');
    expect(prompt).toHaveBeenCalledTimes(2);
  });
  it('treats every non-success as locked', async () => {
    const result = (error: string) => createAuthenticator(async () => ({ success: false, error }))('x');
    expect(await result('user_cancel')).toBe('cancelled');
    expect(await result('system_cancel')).toBe('cancelled');
    expect(await result('passcode_not_set')).toBe('unavailable');
    expect(await result('lockout')).toBe('failed');
    expect(await createAuthenticator(async () => Promise.reject(new Error('native')))('x')).toBe('failed');
  });
});

describe('changing the lock setting', () => {
  const deps = (result: AuthResult, ready = true) => ({
    biometricsReady: async () => ready,
    authenticate: vi.fn(async () => result),
    apply: vi.fn(),
  });
  it('cannot be switched off without successful authentication', async () => {
    for (const result of ['cancelled', 'failed', 'unavailable'] as const) {
      const d = deps(result);
      expect(await changeLockSetting(false, d)).toBeTruthy();
      expect(d.apply).not.toHaveBeenCalled();
    }
  });
  it('switches off after success', async () => {
    const d = deps('success');
    expect(await changeLockSetting(false, d)).toBeNull();
    expect(d.apply).toHaveBeenCalledWith(false);
  });
  it('is not switched on without Face ID set up', async () => {
    const d = deps('success', false);
    expect(await changeLockSetting(true, d)).toContain('ikke sat op');
    expect(d.authenticate).not.toHaveBeenCalled();
    expect(d.apply).not.toHaveBeenCalled();
  });
});
