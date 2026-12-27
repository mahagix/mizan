/**
 * Makes the phone's pending notifications match the plan. Pure apart from the
 * adapter, so failures and overlaps can be tested.
 */
import type { PlannedNotification } from './notificationPlan';

export interface NotificationAdapter {
  list: () => Promise<{ id: string; signature: string }[]>;
  schedule: (item: PlannedNotification, signature: string) => Promise<void>;
  cancel: (id: string) => Promise<void>;
}

export interface SyncResult {
  /** The phone's list could not be read, so nothing was changed. */
  error: boolean;
  failed: number;
}

export const signatureOf = (p: PlannedNotification) => JSON.stringify([p.title, p.body, p.label, p.category, p.trigger]);

/** Keep one item per stable native identifier while preserving the input order. */
export function uniqueByNotificationId<T extends { id: string }>(items: T[]): T[] {
  const unique = new Map<string, T>();
  for (const item of items) if (!unique.has(item.id)) unique.set(item.id, item);
  return [...unique.values()];
}

export async function syncNotifications(items: PlannedNotification[], adapter: NotificationAdapter, canSchedule: boolean): Promise<SyncResult> {
  let scheduled: { id: string; signature: string }[];
  try {
    scheduled = await adapter.list();
  } catch {
    return { error: true, failed: 0 };
  }

  // IDs are stable logical notification IDs. If old runs left duplicates behind,
  // cancel that ID once (the native adapters cancel every request with that ID)
  // and recreate only one copy below.
  const existing = new Map<string, string>();
  const counts = new Map<string, number>();
  for (const item of scheduled) {
    counts.set(item.id, (counts.get(item.id) ?? 0) + 1);
    if (!existing.has(item.id)) existing.set(item.id, item.signature);
  }

  // A malformed or colliding plan must never create multiple native requests
  // for one stable ID. The planner orders items before calling the sync layer,
  // so keeping the first entry is deterministic.
  const wantedItems = uniqueByNotificationId(items);
  let failed = 0;
  const wanted = new Set(wantedItems.map((x) => x.id));
  const blocked = new Set<string>();

  // Cancel obsolete requests, duplicate IDs, and changed requests before
  // scheduling. Cancelling before replacement avoids relying on platform-
  // specific behavior for reusing an identifier.
  for (const [id, signature] of existing) {
    const duplicate = (counts.get(id) ?? 0) > 1;
    const changed = canSchedule && wantedItems.some((item) => item.id === id && signatureOf(item) !== signature);
    if (wanted.has(id) && !duplicate && !changed) continue;
    try {
      await adapter.cancel(id);
      existing.delete(id);
    } catch {
      failed++;
      blocked.add(id);
    }
  }
  if (!canSchedule) return { error: false, failed };

  for (const item of wantedItems) {
    const signature = signatureOf(item);
    if (blocked.has(item.id) || existing.get(item.id) === signature) continue;
    try {
      await adapter.schedule(item, signature);
    } catch {
      failed++;
    }
  }
  return { error: false, failed };
}

/**
 * Never runs two jobs at once. Requests made while a job runs are combined into
 * one more run afterwards, which sees the newest data.
 */
export function createRunner(job: () => Promise<void>) {
  let running: Promise<void> | null = null;
  let again = false;
  return function request(): Promise<void> {
    again = true;
    running ??= (async () => {
      try {
        while (again) {
          again = false;
          await job().catch(() => undefined);
        }
      } finally {
        running = null;
      }
    })();
    return running;
  };
}
