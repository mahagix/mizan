/**
 * Saves the user's data when the app has crashed. Runs without the app state,
 * straight from storage, and never changes anything.
 */
import type { AuthResult } from './authenticate';
import { parseState } from './migrate';
import type { AppState } from './types';

export type ExportOutcome = 'shared' | 'empty' | 'denied' | 'failed';

export async function emergencyExport(deps: {
  read: () => Promise<string | null>;
  authenticate: () => Promise<AuthResult>;
  shareBackup: (state: AppState) => Promise<unknown>;
  shareRaw: (text: string) => Promise<unknown>;
}): Promise<ExportOutcome> {
  try {
    const raw = await deps.read();
    if (raw === null) return 'empty';
    let state: AppState | null = null;
    try {
      state = parseState(raw).state;
    } catch {
      // Unreadable data is saved exactly as it is.
    }
    // Ask unless we know the lock is off. A phone without a passcode cannot be asked.
    if (!state || state.settings.biometricLock) {
      const result = await deps.authenticate();
      if (result !== 'success' && result !== 'unavailable') return 'denied';
    }
    if (state) {
      try {
        await deps.shareBackup(state);
        return 'shared';
      } catch {
        // Fall back to the text alone, without photos.
      }
    }
    await deps.shareRaw(raw);
    return 'shared';
  } catch {
    return 'failed';
  }
}
