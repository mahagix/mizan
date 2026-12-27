import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { useStore } from '@/context/AppStore';
import { TabScreen } from '@/components/Screen';
import { Badge, Body, Card, fonts, ListRow, SectionTitle } from '@/components/ui';
import { MODULES } from '@/lib/modules';
import { habitStats } from '@/lib/habits';
import { todayKey } from '@/lib/date';

export default function MyLife() {
  const c = useColors();
  const { state, syncReport } = useStore();
  const p = state.profile;
  const today = todayKey();
  const active = state.habits.filter((h) => !h.archived);
  const rates = active.map((h) => habitStats(state, h, today, 30).rate).filter((r): r is number => r !== null);
  const avg = rates.length ? Math.round(rates.reduce((a, b) => a + b, 0) / rates.length) : null;

  return (
    <TabScreen title="Mit liv">
      <Card onPress={() => router.push('/profile')} testID="profile-card" style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <View style={[styles.avatar, { backgroundColor: c.primary }]}>
            <Text style={styles.avatarText}>{p?.name.charAt(0).toUpperCase()}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.name, { color: c.foreground }]}>{p?.name}</Text>
            <Body muted size={13}>{state.household?.name}</Body>
          </View>
          <Feather name="chevron-right" size={18} color={c.mutedForeground} />
        </View>
        {p?.values.length ? (
          <View style={styles.values}>
            {p.values.slice(0, 6).map((v) => (
              <Badge key={v} label={v} tone="primary" />
            ))}
          </View>
        ) : null}
        <View style={[styles.localNote, { backgroundColor: c.accentSoft }]}>
          <Feather name="smartphone" size={13} color="#7A6A50" />
          <Text style={styles.localText}>Lokal tilstand · data gemmes kun på denne enhed</Text>
        </View>
      </Card>

      <View style={styles.stats}>
        <Stat label="Aktive vaner" value={`${active.length}`} />
        <Stat label="Gns. 30 dage" value={avg === null ? '—' : `${avg}%`} hint={avg === null ? 'Ingen data endnu' : 'af planlagte dage'} />
        <Stat label="Dagbog" value={`${state.journal.length}`} hint="indlæg" />
      </View>

      <SectionTitle title="Planlægning" />
      <Card style={{ paddingVertical: 4 }}>
        <ListRow testID="go-life-plan" icon="map" label="Livsplan" sub={`${state.lifePlan.length} områder`} onPress={() => router.push('/life-plan')} />
        <ListRow testID="go-habits" icon="check-circle" label="Vaner og rutiner" sub="Morgen, dag, aften, weekend og ferie" onPress={() => router.push('/habits')} />
        <ListRow testID="go-tasks" icon="check-square" label="Opgaver" sub={`${state.tasks.filter((t) => !t.done).length} åbne`} onPress={() => router.push('/tasks')} />
        <ListRow testID="go-family" icon="users" label="Familie" sub={`${state.household?.members.length ?? 0} medlemmer`} onPress={() => router.push('/family')} />
      </Card>

      <SectionTitle title="Livsområder" />
      <View style={styles.grid}>
        {MODULES.map((m) => (
          <Pressable
            key={m.key}
            testID={`module-${m.key}`}
            onPress={() => router.push({ pathname: '/module/[key]', params: { key: m.key } })}
            style={({ pressed }) => [styles.module, { backgroundColor: c.card, shadowColor: c.shadow, opacity: pressed ? 0.75 : 1 }]}
          >
            <View style={[styles.moduleIcon, { backgroundColor: c.primarySoft }]}>
              <Feather name={m.icon as keyof typeof Feather.glyphMap} size={18} color={c.primary} />
            </View>
            <Text style={[styles.moduleTitle, { color: c.foreground }]}>{m.title}</Text>
            <Text style={[styles.moduleSoon, { color: c.mutedForeground }]}>Kommer senere</Text>
          </Pressable>
        ))}
      </View>

      <SectionTitle title="App" />
      <Card style={{ paddingVertical: 4 }}>
        <ListRow testID="go-notifications" icon="bell" label="Notifikationer" sub={!state.settings.notifications.enabled ? 'Slået fra' : syncReport?.permission === 'denied' ? 'Blokeret i telefonens indstillinger' : 'Slået til'} onPress={() => router.push('/notifications')} />
        <ListRow testID="go-settings" icon="settings" label="Indstillinger og privatliv" onPress={() => router.push('/settings')} />
      </Card>
    </TabScreen>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  const c = useColors();
  return (
    <View style={[styles.stat, { backgroundColor: c.card, shadowColor: c.shadow }]}>
      <Text style={[styles.statValue, { color: c.foreground }]}>{value}</Text>
      <Text style={[styles.statLabel, { color: c.mutedForeground }]}>{label}</Text>
      {hint ? <Text style={[styles.statHint, { color: c.mutedForeground }]}>{hint}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#FFFFFF', fontFamily: fonts.serifBold, fontSize: 22 },
  name: { fontFamily: fonts.serif, fontSize: 21 },
  values: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  localNote: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 7, borderRadius: 10 },
  localText: { color: '#7A6A50', fontFamily: fonts.medium, fontSize: 12 },
  stats: { flexDirection: 'row', gap: 10 },
  stat: { flex: 1, borderRadius: 16, padding: 14, gap: 2, shadowOpacity: 0.05, shadowRadius: 8, shadowOffset: { width: 0, height: 2 } },
  statValue: { fontFamily: fonts.serif, fontSize: 24 },
  statLabel: { fontFamily: fonts.medium, fontSize: 12 },
  statHint: { fontFamily: fonts.regular, fontSize: 11 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 },
  module: { width: '48.5%', borderRadius: 16, padding: 14, gap: 8, shadowOpacity: 0.05, shadowRadius: 8, shadowOffset: { width: 0, height: 2 } },
  moduleIcon: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  moduleTitle: { fontFamily: fonts.semibold, fontSize: 14 },
  moduleSoon: { fontFamily: fonts.regular, fontSize: 12 },
});
