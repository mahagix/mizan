import React, { useCallback, useEffect, useState } from 'react';
import { Linking, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useColors } from '@/hooks/useColors';
import { useStore } from '@/context/AppStore';
import { showToast } from '@/lib/toast';
import { TimeField } from '@/components/pickers';
import { Body, Button, Card, Chip, fonts, ListRow, SectionTitle, ToggleRow } from '@/components/ui';
import { DA_WEEKDAYS_SHORT, formatShortDate, isValidHM, toKey } from '@/lib/date';
import { getPermission, getScheduled, notificationsSupported, PermissionState, requestPermission, ScheduledInfo } from '@/lib/notifications';
import type { NotificationCategory, NotificationSettings } from '@/lib/types';

const CATEGORY_LABELS: Record<NotificationCategory, { label: string; sub: string }> = {
  morning: { label: 'Morgenbriefing', sub: 'Dagens prioriteter og rutiner' },
  habits: { label: 'Vaner', sub: 'Kun vaner med påmindelse, og kun hvis de ikke er gennemført' },
  calendar: { label: 'Kalender', sub: 'Begivenheder med påmindelse — også i stilletid' },
  evening: { label: 'Aftenrefleksion', sub: 'Et blidt skub til at se tilbage på dagen' },
  weeklyReview: { label: 'Ugentlig gennemgang', sub: 'Én gang om ugen' },
  custom: { label: 'Egne påmindelser', sub: 'Dem du selv opretter' },
};

const TRIGGER_LABEL = { date: 'Én gang', daily: 'Dagligt', weekly: 'Ugentligt', monthly: 'Månedligt', yearly: 'Årligt' } as const;

const REPEAT_LABEL = { once: 'Én gang', daily: 'Dagligt', weekdays: 'Hverdage', weekly: 'Ugentligt' } as const;

export default function NotificationsScreen() {
  const c = useColors();
  const store = useStore();
  const n = store.state.settings.notifications;
  const [perm, setPerm] = useState<PermissionState>('undetermined');
  const [scheduled, setScheduled] = useState<ScheduledInfo[]>([]);
  const [times, setTimes] = useState({ quietStart: n.quietStart, quietEnd: n.quietEnd, morningTime: n.morningTime, eveningTime: n.eveningTime, weeklyReviewTime: n.weeklyReviewTime });
  const [timeError, setTimeError] = useState<string | null>(null);

  const refresh = useCallback(() => {
    getPermission().then(setPerm).catch(() => setPerm('unsupported'));
    getScheduled().then(setScheduled).catch(() => setScheduled([]));
  }, []);

  useEffect(refresh, [refresh, store.scheduleVersion]);

  const set = (patch: Partial<NotificationSettings>) => store.updateSettings((s) => ({ ...s, notifications: { ...s.notifications, ...patch } }));

  const enable = async (v: boolean) => {
    if (v && notificationsSupported) {
      const p = perm === 'granted' ? perm : await requestPermission();
      setPerm(p);
    }
    set({ enabled: v });
  };

  const allow = async () => {
    setPerm(await requestPermission());
    store.resync();
  };
  const report = store.syncReport;

  const saveTimes = () => {
    if (Object.values(times).some((t) => !isValidHM(t))) {
      setTimeError('Alle tider skal være i formatet TT:MM.');
      return;
    }
    setTimeError(null);
    set(times);
    showToast('Tiderne er gemt');
  };

  return (
    <ScrollView style={{ backgroundColor: c.background }} contentContainerStyle={{ padding: 20, gap: 12, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
      {!notificationsSupported ? (
        <Card style={{ backgroundColor: c.accentSoft }}>
          <Body size={13.5}>Notifikationer virker kun i appen på iPhone eller Android — ikke i browser-forhåndsvisningen.</Body>
        </Card>
      ) : perm === 'denied' ? (
        <Card style={{ gap: 10, backgroundColor: c.accentSoft }}>
          <Body size={13.5}>Notifikationer er slået fra for MIZAN i telefonens indstillinger. Ingen påmindelser kan sendes, før du tillader dem.</Body>
          {Platform.OS !== 'web' ? <Button title="Åbn indstillinger" variant="secondary" onPress={() => Linking.openSettings().catch(() => undefined)} /> : null}
        </Card>
      ) : perm === 'undetermined' && n.enabled ? (
        <Card style={{ gap: 10, backgroundColor: c.accentSoft }}>
          <Body size={13.5}>MIZAN har endnu ikke tilladelse til at sende notifikationer.</Body>
          <Button title="Tillad notifikationer" variant="secondary" onPress={allow} />
        </Card>
      ) : null}
      {report && n.enabled && (report.error || report.failed > 0) ? (
        <Card style={{ gap: 10, backgroundColor: c.accentSoft }}>
          <Body size={13.5} style={{ color: c.destructive }}>
            {report.error ? 'Telefonens plan kunne ikke læses, så påmindelserne er ikke opdateret.' : `${report.failed} påmindelse(r) kunne ikke planlægges.`}
          </Body>
          <Button title="Prøv igen" variant="secondary" onPress={store.resync} />
        </Card>
      ) : null}

      <Card style={{ paddingVertical: 6 }}>
        <ToggleRow testID="notif-enabled" label="Notifikationer" sub="Rolige påmindelser — aldrig skyld eller pres" value={n.enabled} onChange={enable} />
        <ToggleRow testID="notif-hide" label="Skjul indhold" sub="Låseskærmen viser kun MIZAN og “Du har en påmindelse”" value={n.hideContent} onChange={(hideContent) => set({ hideContent })} />
      </Card>

      {n.enabled && (
        <>
          <SectionTitle title="Kategorier" />
          <Card style={{ paddingVertical: 4 }}>
            {(Object.keys(CATEGORY_LABELS) as NotificationCategory[]).map((k) => (
              <ToggleRow key={k} label={CATEGORY_LABELS[k].label} sub={CATEGORY_LABELS[k].sub} value={n.categories[k]} onChange={(v) => set({ categories: { ...n.categories, [k]: v } })} />
            ))}
          </Card>

          <SectionTitle title="Tider" />
          <Card style={{ gap: 12 }}>
            <TimeField label="Stilletid fra" value={times.quietStart} onChange={(t) => setTimes((x) => ({ ...x, quietStart: t }))} />
            <TimeField label="Stilletid til" value={times.quietEnd} onChange={(t) => setTimes((x) => ({ ...x, quietEnd: t }))} />
            <TimeField label="Morgen" value={times.morningTime} onChange={(t) => setTimes((x) => ({ ...x, morningTime: t }))} />
            <TimeField label="Aften" value={times.eveningTime} onChange={(t) => setTimes((x) => ({ ...x, eveningTime: t }))} />
            <Text style={[styles.label, { color: c.mutedForeground }]}>Ugentlig gennemgang</Text>
            <View style={styles.wrap}>
              {DA_WEEKDAYS_SHORT.map((d, i) => (
                <Chip key={d} label={d} selected={n.weeklyReviewDay === i + 1} onPress={() => set({ weeklyReviewDay: i + 1 })} />
              ))}
            </View>
            <TimeField label="Tidspunkt" value={times.weeklyReviewTime} onChange={(t) => setTimes((x) => ({ ...x, weeklyReviewTime: t }))} />
            {timeError ? <Text style={{ color: c.destructive, fontFamily: fonts.regular, fontSize: 13 }}>{timeError}</Text> : null}
            <Button testID="notif-save-times" title="Gem tider" variant="secondary" onPress={saveTimes} />
          </Card>
        </>
      )}

      <SectionTitle title="Egne påmindelser" action="Ny" onAction={() => router.push({ pathname: '/reminder/[id]', params: { id: 'new' } })} testID="add-reminder" />
      <Card style={{ paddingVertical: store.state.reminders.length ? 4 : 14 }}>
        {store.state.reminders.length === 0 ? (
          <Body muted size={13.5}>Ingen egne påmindelser endnu.</Body>
        ) : (
          store.state.reminders.map((r) => (
            <ListRow
              key={r.id}
              icon={r.enabled ? 'bell' : 'bell-off'}
              label={r.title}
              sub={`${REPEAT_LABEL[r.repeat]} kl. ${r.time}${r.repeat === 'once' ? ` · ${formatShortDate(r.date)}` : ''}`}
              onPress={() => router.push({ pathname: '/reminder/[id]', params: { id: r.id } })}
            />
          ))
        )}
      </Card>

      <SectionTitle title="Planlagt på telefonen" action="Opdater" onAction={() => { store.resync(); refresh(); }} />
      <Card style={{ gap: 8 }}>
        {!notificationsSupported ? (
          <Body muted size={13.5}>Ikke tilgængeligt i browseren.</Body>
        ) : !n.enabled || perm !== 'granted' ? (
          <Body muted size={13.5}>Ingen notifikationer er planlagt.</Body>
        ) : scheduled.length === 0 ? (
          <Body muted size={13.5}>Ingen notifikationer er planlagt.</Body>
        ) : (
          <>
            <Body muted size={12.5}>Telefonen har {scheduled.length} planlagte, vist efter næste tidspunkt. Gentagne påmindelser fortsætter, også når appen ikke åbnes.</Body>
            {scheduled.map((s) => (
              <View key={s.id} style={styles.schedRow}>
                <Text style={[styles.schedTime, { color: c.mutedForeground }]}>
                  {`${formatShortDate(toKey(s.fireAt), s.fireAt.getFullYear() !== new Date().getFullYear())} ${String(s.fireAt.getHours()).padStart(2, '0')}:${String(s.fireAt.getMinutes()).padStart(2, '0')}`}
                </Text>
                <Text style={[styles.schedTitle, { color: c.foreground }]} numberOfLines={1}>{s.title}</Text>
                <Text style={[styles.schedRepeat, { color: c.mutedForeground }]}>{TRIGGER_LABEL[s.repeat]}</Text>
              </View>
            ))}
          </>
        )}
        {report && n.enabled && report.omitted.limit > 0 ? <Body muted size={12.5}>{report.omitted.limit} senere påmindelse(r) venter, fordi iPhone har en grænse. De planlægges, når du åbner appen igen.</Body> : null}
        {report && n.enabled && report.omitted.cap > 0 ? <Body muted size={12.5}>{report.omitted.cap} vane(r) eller faste påmindelser er udeladt på nogle dage på grund af dit valg af antal påmindelser i profilen.</Body> : null}
        {report && n.enabled && report.omitted.quiet > 0 ? <Body muted size={12.5}>{report.omitted.quiet} påmindelse(r) ligger i stilletiden og sendes ikke.</Body> : null}
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  label: { fontFamily: fonts.medium, fontSize: 13 },
  schedRow: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  schedTime: { fontFamily: fonts.medium, fontSize: 12.5, width: 96 },
  schedTitle: { fontFamily: fonts.regular, fontSize: 14, flex: 1 },
  schedRepeat: { fontFamily: fonts.regular, fontSize: 11.5 },
});
