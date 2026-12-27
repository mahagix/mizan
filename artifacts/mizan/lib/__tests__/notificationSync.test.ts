import { describe, expect, it, vi } from 'vitest';
import type { PlannedNotification } from '../notificationPlan';
import { createRunner, NotificationAdapter, signatureOf, syncNotifications, uniqueByNotificationId } from '../notificationSync';

const item = (id: string, title = id): PlannedNotification => ({
  id, category: 'custom', label: title, title, body: '', trigger: { type: 'daily', hour: 7, minute: 0 }, next: 0,
});

function phone(initial: PlannedNotification[] = []) {
  const pending = new Map(initial.map((x) => [x.id, signatureOf(x)]));
  const adapter = {
    list: vi.fn(async () => [...pending].map(([id, signature]) => ({ id, signature }))),
    schedule: vi.fn(async (x: PlannedNotification, s: string) => void pending.set(x.id, s)),
    cancel: vi.fn(async (id: string) => void pending.delete(id)),
  } satisfies NotificationAdapter;
  return { pending, adapter };
}

describe('sync', () => {
  it('deduplicates scheduled-list rendering by stable ID, not position', () => {
    const first = { id: 'mizan:morning:daily', title: 'Morgen', fireAt: new Date(1) };
    const duplicate = { ...first, title: 'Gammel kopi', fireAt: new Date(2) };
    expect(uniqueByNotificationId([first, duplicate])).toEqual([first]);
  });
  it('only changes what differs, so nothing is duplicated', async () => {
    const { pending, adapter } = phone([item('a'), item('b'), item('old-random-id')]);
    await syncNotifications([item('a'), item('b', 'ny titel'), item('c')], adapter, true);
    expect([...pending.keys()].sort()).toEqual(['a', 'b', 'c']);
    expect(adapter.schedule.mock.calls.map((x) => x[0].id)).toEqual(['b', 'c']);
    expect(adapter.cancel).toHaveBeenCalledWith('old-random-id');
    adapter.schedule.mockClear();
    await syncNotifications([item('a'), item('b', 'ny titel'), item('c')], adapter, true);
    expect(adapter.schedule).not.toHaveBeenCalled();
  });
  it('continues after a failure, reports it and retries next time', async () => {
    const { pending, adapter } = phone([item('a')]);
    adapter.schedule.mockRejectedValueOnce(new Error('x'));
    expect(await syncNotifications([item('a', 'ny'), item('b')], adapter, true)).toEqual({ error: false, failed: 1 });
    expect([...pending.keys()]).toEqual(['b']); // the outdated 'a' is not left behind
    expect((await syncNotifications([item('a', 'ny'), item('b')], adapter, true)).failed).toBe(0);
    expect(pending.size).toBe(2);
  });
  it('clears duplicate native requests for one stable ID and schedules only one replacement', async () => {
    const desired = item('mizan:morning:daily', 'Morgen');
    const pending = [
      { id: desired.id, signature: 'old' },
      { id: desired.id, signature: 'old' },
    ];
    const list = vi.fn(async () => pending.map((x) => ({ ...x })));
    const cancel = vi.fn(async (id: string) => {
      for (let i = pending.length - 1; i >= 0; i--) if (pending[i].id === id) pending.splice(i, 1);
    });
    const schedule = vi.fn(async (item: PlannedNotification, signature: string) => {
      pending.push({ id: item.id, signature });
    });
    const adapter: NotificationAdapter = { list, cancel, schedule };

    expect(await syncNotifications([desired, { ...desired }], adapter, true)).toEqual({ error: false, failed: 0 });
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(schedule).toHaveBeenCalledTimes(1);
    expect(schedule).toHaveBeenCalledWith(desired, signatureOf(desired));
    expect(pending).toHaveLength(1);

    cancel.mockClear();
    schedule.mockClear();
    await syncNotifications([desired], adapter, true);
    expect(cancel).not.toHaveBeenCalled();
    expect(schedule).not.toHaveBeenCalled();
    expect(pending).toHaveLength(1);
  });
  it('cancels and replaces a changed notification after an app restart or settings update', async () => {
    const original = item('mizan:morning:daily');
    const changed = { ...item('mizan:morning:daily'), trigger: { type: 'daily' as const, hour: 8, minute: 30 } };
    const { adapter } = phone([original]);
    await syncNotifications([changed], adapter, true);
    expect(adapter.cancel).toHaveBeenCalledWith(changed.id);
    expect(adapter.schedule).toHaveBeenCalledTimes(1);
    adapter.cancel.mockClear();
    adapter.schedule.mockClear();

    await syncNotifications([changed], adapter, true);
    expect(adapter.cancel).not.toHaveBeenCalled();
    expect(adapter.schedule).not.toHaveBeenCalled();
  });
  it('changes nothing if the phone cannot be read', async () => {
    const { adapter } = phone([item('a')]);
    adapter.list.mockRejectedValueOnce(new Error('x'));
    expect((await syncNotifications([], adapter, true)).error).toBe(true);
    expect(adapter.cancel).not.toHaveBeenCalled();
  });
  it('without permission still cancels, but schedules nothing', async () => {
    const { pending, adapter } = phone([item('a'), item('gone')]);
    await syncNotifications([item('a'), item('b')], adapter, false);
    expect([...pending.keys()]).toEqual(['a']);
    expect(adapter.schedule).not.toHaveBeenCalled();
  });
});

describe('runner', () => {
  it('never overlaps and runs once more for requests made meanwhile', async () => {
    let active = 0;
    let most = 0;
    let runs = 0;
    const request = createRunner(async () => {
      most = Math.max(most, ++active);
      runs++;
      await new Promise((r) => setTimeout(r, 5));
      active--;
    });
    await Promise.all([request(), request(), request()]);
    expect([most, runs]).toEqual([1, 2]); // the run in progress, then one for the rest
    const first = request();
    await Promise.resolve();
    request();
    request();
    await first;
    expect([most, runs]).toEqual([1, 4]);
  });
  it('keeps working after a job fails', async () => {
    const job = vi.fn(async () => {}).mockRejectedValueOnce(new Error('x'));
    const request = createRunner(job);
    await request();
    await request();
    expect(job).toHaveBeenCalledTimes(2);
  });
});
