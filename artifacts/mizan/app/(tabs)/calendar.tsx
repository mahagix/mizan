import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { useStore } from '@/context/AppStore';
import { TabScreen } from '@/components/Screen';
import { Body, Card, EmptyState, fonts, haptic, IconButton, Segmented } from '@/components/ui';
import {
  addDays,
  addMonths,
  capitalize,
  DA_MONTHS,
  DA_WEEKDAYS_SHORT,
  daysInMonth,
  eventsOn,
  formatLongDate,
  formatMonthYear,
  fromKey,
  isoWeekday,
  isoWeekNumber,
  startOfWeek,
  toKey,
  todayKey,
} from '@/lib/date';
import type { CalendarEvent, DateKey } from '@/lib/types';

type View_ = 'day' | 'week' | 'month' | 'year';
type Filter = 'all' | 'private' | 'family';

export default function CalendarScreen() {
  const c = useColors();
  const { state } = useStore();
  const today = todayKey();
  const [view, setView] = useState<View_>('month');
  const [selected, setSelected] = useState<DateKey>(today);
  const [filter, setFilter] = useState<Filter>('all');

  const events = useMemo(
    () => state.events.filter((e) => filter === 'all' || e.visibility === filter),
    [state.events, filter],
  );
  const catColor = (id: string) => state.categories.find((x) => x.id === id)?.color ?? c.primary;

  const step = (dir: 1 | -1) => {
    haptic();
    if (view === 'day') setSelected(addDays(selected, dir));
    else if (view === 'week') setSelected(addDays(selected, 7 * dir));
    else if (view === 'month') setSelected(addMonths(selected, dir));
    else setSelected(addMonths(selected, 12 * dir));
  };

  const sel = fromKey(selected);
  const heading =
    view === 'day'
      ? capitalize(formatLongDate(selected))
      : view === 'week'
        ? `Uge ${isoWeekNumber(selected)} · ${sel.getFullYear()}`
        : view === 'month'
          ? formatMonthYear(selected)
          : `${sel.getFullYear()}`;

  const openNew = (date: DateKey) => router.push({ pathname: '/event/[id]', params: { id: 'new', date } });

  return (
    <TabScreen
      title="Kalender"
      right={<IconButton testID="add-event" icon="plus" filled onPress={() => openNew(selected)} accessibilityLabel="Ny begivenhed" />}
    >
      <Segmented
        options={[
          { value: 'day', label: 'Dag' },
          { value: 'week', label: 'Uge' },
          { value: 'month', label: 'Måned' },
          { value: 'year', label: 'År' },
        ]}
        value={view}
        onChange={setView}
      />

      <View style={styles.navRow}>
        <Pressable accessibilityRole="button" accessibilityLabel="Forrige" testID="cal-prev" onPress={() => step(-1)} hitSlop={10} style={styles.navBtn}>
          <Feather name="chevron-left" size={22} color={c.primary} />
        </Pressable>
        <Text style={[styles.heading, { color: c.foreground }]} numberOfLines={1}>{heading}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Næste" testID="cal-next" onPress={() => step(1)} hitSlop={10} style={styles.navBtn}>
          <Feather name="chevron-right" size={22} color={c.primary} />
        </Pressable>
      </View>

      <View style={styles.filterRow}>
        {(['all', 'private', 'family'] as Filter[]).map((f) => (
          <Pressable key={f} hitSlop={8} accessibilityRole="button" accessibilityState={{ selected: filter === f }} onPress={() => { haptic(); setFilter(f); }} style={[styles.filterChip, { backgroundColor: filter === f ? c.primarySoft : 'transparent' }]}>
            <Text style={[styles.filterText, { color: filter === f ? c.primary : c.mutedForeground }]}>
              {f === 'all' ? 'Alle' : f === 'private' ? 'Private' : 'Familie'}
            </Text>
          </Pressable>
        ))}
        {selected !== today ? (
          <Pressable testID="cal-today" onPress={() => setSelected(today)} style={[styles.filterChip, { marginLeft: 'auto' }]}>
            <Text style={[styles.filterText, { color: c.primary }]}>I dag</Text>
          </Pressable>
        ) : null}
      </View>

      {view === 'month' && (
        <>
          <MonthGrid monthKey={selected} selected={selected} today={today} events={events} catColor={catColor} onSelect={setSelected} />
          <DayList day={selected} events={events} catColor={catColor} onAdd={() => openNew(selected)} />
        </>
      )}

      {view === 'week' && (
        <View style={{ gap: 10 }}>
          {Array.from({ length: 7 }, (_, i) => addDays(startOfWeek(selected), i)).map((k) => (
            <DayList key={k} day={k} events={events} catColor={catColor} onAdd={() => openNew(k)} compact highlight={k === today} />
          ))}
        </View>
      )}

      {view === 'day' && <DayList day={selected} events={events} catColor={catColor} onAdd={() => openNew(selected)} showWork />}

      {view === 'year' && (
        <View style={styles.yearGrid}>
          {Array.from({ length: 12 }, (_, m) => {
            const first = toKey(new Date(sel.getFullYear(), m, 1));
            let count = 0;
            for (let d = 0; d < daysInMonth(sel.getFullYear(), m); d++) count += eventsOn(events, addDays(first, d)).length;
            return (
              <Pressable
                key={m}
                testID={`year-month-${m}`}
                onPress={() => {
                  setSelected(first);
                  setView('month');
                }}
                style={({ pressed }) => [styles.yearCell, { backgroundColor: c.card, opacity: pressed ? 0.7 : 1, shadowColor: c.shadow }]}
              >
                <Text style={[styles.yearMonth, { color: c.foreground }]}>{capitalize(DA_MONTHS[m])}</Text>
                <MiniMonth year={sel.getFullYear()} month={m} today={today} />
                <Text style={[styles.yearCount, { color: count ? c.secondary : c.mutedForeground }]}>
                  {count ? `${count} ${count === 1 ? 'begivenhed' : 'begivenheder'}` : 'Ingen'}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}
    </TabScreen>
  );
}

function MonthGrid({ monthKey, selected, today, events, catColor, onSelect }: { monthKey: DateKey; selected: DateKey; today: DateKey; events: CalendarEvent[]; catColor: (id: string) => string; onSelect: (k: DateKey) => void }) {
  const c = useColors();
  const d = fromKey(monthKey);
  const first = toKey(new Date(d.getFullYear(), d.getMonth(), 1));
  const lead = isoWeekday(first) - 1;
  const total = daysInMonth(d.getFullYear(), d.getMonth());
  const cells: (DateKey | null)[] = [...Array(lead).fill(null), ...Array.from({ length: total }, (_, i) => addDays(first, i))];
  while (cells.length % 7) cells.push(null);

  return (
    <Card style={{ padding: 12 }}>
      <View style={styles.weekHeader}>
        {DA_WEEKDAYS_SHORT.map((w) => (
          <Text key={w} style={[styles.weekday, { color: c.mutedForeground }]}>{w}</Text>
        ))}
      </View>
      <View style={styles.grid}>
        {cells.map((k, i) => {
          if (!k) return <View key={`e${i}`} style={styles.cell} />;
          const evs = eventsOn(events, k);
          const isSel = k === selected;
          const isToday = k === today;
          return (
            <Pressable accessibilityRole="button" accessibilityLabel={`${formatLongDate(k)}, ${evs.length} begivenheder`} key={k} testID={`day-${k}`} onPress={() => onSelect(k)} style={styles.cell}>
              <View style={[styles.dayCircle, isSel && { backgroundColor: c.primary }, !isSel && isToday && { borderWidth: 1.5, borderColor: c.primary }]}>
                <Text style={[styles.dayNum, { color: isSel ? c.primaryForeground : c.foreground, fontFamily: isToday || isSel ? fonts.semibold : fonts.regular }]}>
                  {fromKey(k).getDate()}
                </Text>
              </View>
              <View style={styles.dots}>
                {evs.slice(0, 3).map((e) => (
                  <View key={e.id} style={[styles.dot, { backgroundColor: catColor(e.categoryId) }]} />
                ))}
              </View>
            </Pressable>
          );
        })}
      </View>
    </Card>
  );
}

function MiniMonth({ year, month, today }: { year: number; month: number; today: DateKey }) {
  const c = useColors();
  const first = toKey(new Date(year, month, 1));
  const lead = isoWeekday(first) - 1;
  const total = daysInMonth(year, month);
  const cells: (number | null)[] = [...Array(lead).fill(null), ...Array.from({ length: total }, (_, i) => i + 1)];
  return (
    <View style={styles.miniGrid}>
      {cells.map((n, i) => {
        const isToday = n !== null && toKey(new Date(year, month, n)) === today;
        return (
          <View key={i} style={styles.miniCell}>
            {n !== null ? <View style={[styles.miniDot, { backgroundColor: isToday ? c.primary : c.border }]} /> : null}
          </View>
        );
      })}
    </View>
  );
}

function DayList({ day, events, catColor, onAdd, compact, highlight, showWork }: { day: DateKey; events: CalendarEvent[]; catColor: (id: string) => string; onAdd: () => void; compact?: boolean; highlight?: boolean; showWork?: boolean }) {
  const c = useColors();
  const { state } = useStore();
  const list = eventsOn(events, day);
  const p = state.profile;
  const isWorkDay = !!p?.workStart && !!p?.workEnd && p.workDays.includes(isoWeekday(day));
  return (
    <Card style={{ gap: 4, paddingVertical: compact ? 12 : 16, borderWidth: highlight ? 1.5 : 0, borderColor: c.secondary }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text style={[styles.dayTitle, { color: c.foreground }]}>{capitalize(formatLongDate(day))}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={`Ny begivenhed ${formatLongDate(day)}`} testID={`add-${day}`} onPress={onAdd} hitSlop={14}>
          <Feather name="plus-circle" size={20} color={c.secondary} />
        </Pressable>
      </View>
      {(showWork || compact) && isWorkDay ? (
        <Text style={[styles.workText, { color: c.accent }]}>Arbejde {p?.workStart}–{p?.workEnd}</Text>
      ) : null}
      {list.length === 0 ? (
        compact ? <Body muted size={13}>Intet planlagt</Body> : <EmptyState icon="calendar" title="Intet planlagt" text="Tryk på + for at tilføje en begivenhed." />
      ) : (
        list.map((e) => (
          <Pressable key={e.id} testID={`event-${e.id}`} onPress={() => router.push({ pathname: '/event/[id]', params: { id: e.id } })} style={({ pressed }) => [styles.eventRow, { opacity: pressed ? 0.6 : 1 }]}>
            <Text style={[styles.eventTime, { color: c.mutedForeground }]}>{e.allDay ? 'Hele\ndagen' : `${e.start}${e.end ? `\n${e.end}` : ''}`}</Text>
            <View style={[styles.eventBar, { backgroundColor: catColor(e.categoryId) }]} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.eventTitle, { color: c.foreground }]}>{e.title}</Text>
              <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                <Text style={[styles.eventMeta, { color: c.mutedForeground }]}>{state.categories.find((x) => x.id === e.categoryId)?.name}</Text>
                {e.visibility === 'family' ? <Feather name="users" size={12} color={c.mutedForeground} /> : <Feather name="lock" size={11} color={c.mutedForeground} />}
                {e.recurrence !== 'none' ? <Feather name="repeat" size={12} color={c.mutedForeground} /> : null}
                {e.reminderMinutes !== undefined ? <Feather name="bell" size={12} color={c.mutedForeground} /> : null}
              </View>
            </View>
          </Pressable>
        ))
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  navRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  navBtn: { padding: 6 },
  heading: { fontFamily: fonts.serif, fontSize: 20, flex: 1, textAlign: 'center' },
  filterRow: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  filterChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 },
  filterText: { fontFamily: fonts.medium, fontSize: 13 },
  weekHeader: { flexDirection: 'row', marginBottom: 6 },
  weekday: { flex: 1, textAlign: 'center', fontFamily: fonts.medium, fontSize: 11.5 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, alignItems: 'center', paddingVertical: 4, height: 50 },
  dayCircle: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  dayNum: { fontSize: 15 },
  dots: { flexDirection: 'row', gap: 3, marginTop: 3, height: 5 },
  dot: { width: 5, height: 5, borderRadius: 3 },
  dayTitle: { fontFamily: fonts.semibold, fontSize: 15 },
  workText: { fontFamily: fonts.medium, fontSize: 12.5 },
  eventRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  eventTime: { width: 44, fontFamily: fonts.medium, fontSize: 12, lineHeight: 16 },
  eventBar: { width: 3.5, alignSelf: 'stretch', borderRadius: 2 },
  eventTitle: { fontFamily: fonts.medium, fontSize: 15 },
  eventMeta: { fontFamily: fonts.regular, fontSize: 12.5 },
  yearGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 },
  yearCell: { width: '48.5%', borderRadius: 16, padding: 12, gap: 8, shadowOpacity: 0.05, shadowRadius: 8, shadowOffset: { width: 0, height: 2 } },
  yearMonth: { fontFamily: fonts.semibold, fontSize: 14 },
  yearCount: { fontFamily: fonts.regular, fontSize: 12 },
  miniGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  miniCell: { width: `${100 / 7}%`, height: 9, alignItems: 'center', justifyContent: 'center' },
  miniDot: { width: 4, height: 4, borderRadius: 2 },
});
