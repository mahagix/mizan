import { parseState, StateError } from './migrate';
import type { AppState } from './types';

export interface StoredStateResult {
  raw: string;
  state: AppState;
  repaired: boolean;
  source: 'primary' | 'last-good';
}

/**
 * Resolve the app's primary saved state, with a safe last-good fallback only
 * when the primary key is missing. Existing invalid data must go through
 * Recovery rather than being treated as a new install.
 */
export function resolveStoredState(primaryRaw: string | null, lastGoodRaw: string | null): StoredStateResult | null {
  if (primaryRaw !== null) {
    return { ...parseState(primaryRaw), raw: primaryRaw, source: 'primary' };
  }
  if (lastGoodRaw === null) return null;

  const parsed = parseState(lastGoodRaw);
  if (!parsed.state.onboarded) throw new StateError('corrupt');
  return { ...parsed, raw: lastGoodRaw, source: 'last-good' };
}
