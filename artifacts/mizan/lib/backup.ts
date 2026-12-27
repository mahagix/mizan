/** Backup file format. Pure, so it can be tested. */
import { normaliseState, StateError } from './migrate';
import type { AppState } from './types';

export const BACKUP_FORMAT = 1;
export const PHOTO_DIR = 'journal-photos';

/** A photo reference stored inside the app's own photo folder. Rejects any path tricks. */
export const isManagedPhoto = (ref: string) => /^journal-photos\/[A-Za-z0-9_-]+(\.[A-Za-z0-9]+)?$/.test(ref);

export interface Backup {
  state: AppState;
  /** managed photo reference -> base64 content */
  photos: Record<string, string>;
  exportedAt: string | null;
}

export function serialiseBackup(state: AppState, photos: Record<string, string>, now = new Date()): string {
  return JSON.stringify({ app: 'mizan', format: BACKUP_FORMAT, exportedAt: now.toISOString(), state, photos });
}

/** Accepts a backup file, or the plain JSON produced by the first version's export. */
export function parseBackup(text: string): Backup {
  let data: any;
  try {
    data = JSON.parse(text);
  } catch {
    throw new StateError('corrupt');
  }
  const wrapped = data?.app === 'mizan';
  if (wrapped && data.format > BACKUP_FORMAT) throw new StateError('newer');
  const raw = wrapped ? data.state : data;
  // Require something that is recognisably a finished MIZAN profile.
  if (!raw || raw.onboarded !== true || typeof raw.schemaVersion !== 'number') throw new StateError('corrupt');
  const { state } = normaliseState(raw);
  const photos: Record<string, string> = {};
  if (wrapped && data.photos && typeof data.photos === 'object') {
    for (const [ref, content] of Object.entries(data.photos)) {
      if (isManagedPhoto(ref) && typeof content === 'string') photos[ref] = content;
    }
  }
  return { state, photos, exportedAt: wrapped && typeof data.exportedAt === 'string' ? data.exportedAt : null };
}
