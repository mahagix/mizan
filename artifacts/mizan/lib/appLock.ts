/** Lock and privacy rules. Pure, so they can be tested. */
import type { AuthResult } from './authenticate';

export const LOCK_AFTER_MS = 60_000;

export type Phase = 'active' | 'inactive' | 'background';

export interface LockState {
  /** True once the owner has been let in (or no lock was on) in this session. */
  unlocked: boolean;
  /** An automatic prompt is waiting. It is used once, so a cancel never loops. */
  promptDue: boolean;
  phase: Phase;
  backgroundedAt: number | null;
}

export type LockEvent =
  | { type: 'phase'; phase: Phase; now: number; lockEnabled: boolean }
  | { type: 'lockOff' }
  | { type: 'promptStarted' }
  | { type: 'unlocked' };

export const initialLock = (phase: Phase): LockState => ({ unlocked: false, promptDue: true, phase, backgroundedAt: null });

export function lockReducer(s: LockState, e: LockEvent): LockState {
  switch (e.type) {
    case 'lockOff':
      return s.unlocked ? s : { ...s, unlocked: true };
    case 'promptStarted':
      return { ...s, promptDue: false };
    case 'unlocked':
      return { ...s, unlocked: true, promptDue: false };
    case 'phase': {
      if (e.phase === 'background') {
        return { ...s, phase: e.phase, backgroundedAt: s.backgroundedAt ?? e.now, promptDue: s.promptDue || !s.unlocked };
      }
      if (e.phase === 'inactive') return { ...s, phase: e.phase };
      const away = s.backgroundedAt === null ? null : e.now - s.backgroundedAt;
      // A clock moved backwards also locks.
      const relock = e.lockEnabled && away !== null && (away > LOCK_AFTER_MS || away < 0);
      return { ...s, phase: e.phase, backgroundedAt: null, unlocked: relock ? false : s.unlocked, promptDue: relock || s.promptDue };
    }
  }
}

export const LOCK_MESSAGES: Record<Exclude<AuthResult, 'success'>, string> = {
  cancelled: 'Godkendelsen blev annulleret.',
  failed: 'Godkendelsen mislykkedes. Prøv igen.',
  unavailable: 'Telefonen kan ikke godkende dig. Slå Face ID eller adgangskode til i telefonens indstillinger, og prøv igen.',
};

/**
 * Turn the lock on or off. Both directions require a successful authentication.
 * Returns a message to show when nothing was changed.
 */
export async function changeLockSetting(
  enable: boolean,
  deps: { biometricsReady: () => Promise<boolean>; authenticate: (message: string) => Promise<AuthResult>; apply: (enabled: boolean) => void },
): Promise<string | null> {
  try {
    if (enable && !(await deps.biometricsReady())) return 'Face ID / Touch ID er ikke sat op på denne enhed.';
    const result = await deps.authenticate(enable ? 'Slå app-lås til' : 'Slå app-lås fra');
    if (result !== 'success') return LOCK_MESSAGES[result];
    deps.apply(enable);
    return null;
  } catch {
    return LOCK_MESSAGES.failed;
  }
}
