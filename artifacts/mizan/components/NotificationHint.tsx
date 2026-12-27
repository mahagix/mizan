import React from 'react';
import { useStore } from '@/context/AppStore';
import { Body } from '@/components/ui';
import { notificationsSupported } from '@/lib/notifications';

/** Tells the user, where a reminder is set, that it cannot currently be delivered. */
export function NotificationHint() {
  const { state, syncReport } = useStore();
  const off = !state.settings.notifications.enabled;
  const blocked = !!syncReport && syncReport.permission !== 'granted';
  if (!notificationsSupported || (!off && !blocked)) return null;
  return <Body muted size={12.5}>{off ? 'Notifikationer er slået fra' : 'MIZAN har ikke tilladelse til notifikationer'}, så du får ikke denne påmindelse endnu.</Body>;
}
