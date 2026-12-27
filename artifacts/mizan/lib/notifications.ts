import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { nextFire, PlannedNotification, Trigger } from './notificationPlan';
import { uniqueByNotificationId, type NotificationAdapter } from './notificationSync';

export const notificationsSupported = Platform.OS !== 'web';

if (notificationsSupported) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

export type PermissionState = 'granted' | 'denied' | 'undetermined' | 'unsupported';

export async function getPermission(): Promise<PermissionState> {
  if (!notificationsSupported) return 'unsupported';
  const { status } = await Notifications.getPermissionsAsync();
  return status as PermissionState;
}

export async function requestPermission(): Promise<PermissionState> {
  if (!notificationsSupported) return 'unsupported';
  const { status } = await Notifications.requestPermissionsAsync();
  return status as PermissionState;
}

const T = Notifications.SchedulableTriggerInputTypes;

function toExpoTrigger(t: Trigger): Notifications.NotificationTriggerInput {
  switch (t.type) {
    case 'date':
      return { type: T.DATE, date: new Date(t.at) };
    case 'daily':
      return { type: T.DAILY, hour: t.hour, minute: t.minute };
    case 'weekly':
      return { type: T.WEEKLY, weekday: t.weekday, hour: t.hour, minute: t.minute };
    case 'monthly':
      return { type: T.MONTHLY, day: t.day, hour: t.hour, minute: t.minute };
    case 'yearly':
      return { type: T.YEARLY, month: t.month, day: t.day, hour: t.hour, minute: t.minute };
  }
}

/** What we store with each notification, because iOS does not give back the fire date. */
interface Stored {
  signature?: string;
  label?: string;
  category?: string;
  trigger?: Trigger;
}

export const deviceNotifications: NotificationAdapter = {
  list: async () =>
    (await Notifications.getAllScheduledNotificationsAsync()).map((n) => ({
      id: n.identifier,
      signature: (n.content.data as Stored | undefined)?.signature ?? '',
    })),
  schedule: async (p: PlannedNotification, signature: string) => {
    const data = { signature, label: p.label, category: p.category, trigger: p.trigger };
    await Notifications.scheduleNotificationAsync({
      identifier: p.id,
      content: { title: p.title, body: p.body, data },
      trigger: toExpoTrigger(p.trigger),
    });
  },
  cancel: (id) => Notifications.cancelScheduledNotificationAsync(id),
};

export interface ScheduledInfo {
  id: string;
  title: string;
  category: string;
  repeat: Trigger['type'];
  fireAt: Date;
}

/** What the operating system has pending, in the order it will fire. */
export async function getScheduled(now = new Date()): Promise<ScheduledInfo[]> {
  if (!notificationsSupported) return [];
  const list = await Notifications.getAllScheduledNotificationsAsync();
  const out: ScheduledInfo[] = [];
  for (const n of list) {
    const data = n.content.data as Stored | undefined;
    const fireAt = data?.trigger ? nextFire(data.trigger, now) : null;
    if (!data?.trigger || !fireAt) continue;
    out.push({ id: n.identifier, title: data.label ?? n.content.title ?? '', category: data.category ?? '', repeat: data.trigger.type, fireAt });
  }
  out.sort((a, b) => a.fireAt.getTime() - b.fireAt.getTime() || a.id.localeCompare(b.id));
  // Sorting first means the earliest upcoming copy wins if the native queue
  // contains duplicate identifiers.
  return uniqueByNotificationId(out);
}
