import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { useStore } from '@/context/AppStore';
import { Body, Button, Card, EmptyState, fonts, SectionTitle } from '@/components/ui';
import { habitStats, ROUTINE_LABELS } from '@/lib/habits';
import { DA_WEEKDAYS_SHORT, isoWeekday, todayKey } from '@/lib/date';
import type { Habit } from '@/lib/types';

export default function HabitsScreen() {
  const c = useColors();
  const { state } = useStore();
  const today = todayKey();
  const order: Habit['routine'][] = ['morning', 'day', 'evening', 'weekend', 'holiday'];
  const active = state.habits.filter((h) => !h.archived);
  const archived = state.habits.filter((h) => h.archived);

  return (
    <ScrollView style={{ backgroundColor: c.background }} contentContainerStyle={{ padding: 20, gap: 12, paddingBottom: 60 }}>
      <Button testID="add-habit" title="Ny vane" icon="plus" onPress={() => router.push({ pathname: '/habit/[id]', params: { id: 'new' } })} />
      <Body muted size={13}>
        Statistik viser de sidste 30 dage og tæller kun dage, hvor vanen var planlagt. Hviledage, sygdom og ferie tæller aldrig som misset.
      </Body>

      {active.length === 0 ? (
        <Card><EmptyState icon="check-circle" title="Ingen aktive vaner" text="Start med én lille vane, du kan holde." /></Card>
      ) : (
        order.map((r) => {
          const list = active.filter((h) => h.routine === r);
          if (!list.length) return null;
          return (
            <View key={r} style={{ gap: 8 }}>
              <SectionTitle title={ROUTINE_LABELS[r]} />
              {list.map((h) => (
                <HabitCard key={h.id} habit={h} today={today} />
              ))}
            </View>
          );
        })
      )}

      {archived.length > 0 && (
        <View style={{ gap: 8 }}>
          <SectionTitle title="Arkiveret" />
          {archived.map((h) => (
            <Card key={h.id} onPress={() => router.push({ pathname: '/habit/[id]', params: { id: h.id } })} style={{ paddingVertical: 14 }}>
              <Text style={[styles.title, { color: c.mutedForeground }]}>{h.title}</Text>
            </Card>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

function HabitCard({ habit, today }: { habit: Habit; today: string }) {
  const c = useColors();
  const { state } = useStore();
  const s = habitStats(state, habit, today, 30);
  return (
    <Card testID={`habit-card-${habit.id}`} onPress={() => router.push({ pathname: '/habit/[id]', params: { id: habit.id } })} style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text style={[styles.title, { color: c.foreground, flex: 1 }]}>{habit.title}</Text>
        <Text style={[styles.rate, { color: s.rate === null ? c.mutedForeground : c.primary }]}>
          {s.rate === null ? 'Ingen data' : `${s.doneDays}/${s.dueDays} dage`}
        </Text>
      </View>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {s.last7.map((d) => (
          <View key={d.key} style={{ alignItems: 'center', gap: 4, flex: 1 }}>
            <View
              style={[
                styles.day,
                {
                  backgroundColor: d.done ? c.secondary : d.due ? c.muted : 'transparent',
                  borderColor: d.due || d.done ? 'transparent' : c.border,
                },
              ]}
            >
              {d.done ? <Feather name="check" size={12} color="#FFFFFF" /> : d.mode !== 'normal' ? <Feather name="pause" size={10} color={c.mutedForeground} /> : null}
            </View>
            <Text style={[styles.dayLabel, { color: d.key === today ? c.primary : c.mutedForeground }]}>{DA_WEEKDAYS_SHORT[isoWeekday(d.key) - 1].charAt(0)}</Text>
          </View>
        ))}
      </View>
      <Text style={[styles.meta, { color: c.mutedForeground }]}>
        {habit.days.length === 0 ? 'Hver dag' : habit.days.map((d) => DA_WEEKDAYS_SHORT[d - 1]).join(', ')}
        {habit.reminderTime ? ` · påmindelse ${habit.reminderTime}` : ''}
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: fonts.semibold, fontSize: 15 },
  rate: { fontFamily: fonts.medium, fontSize: 12.5 },
  day: { width: 26, height: 26, borderRadius: 8, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  dayLabel: { fontFamily: fonts.medium, fontSize: 10.5 },
  meta: { fontFamily: fonts.regular, fontSize: 12.5 },
});
