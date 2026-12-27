import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useColors } from '@/hooks/useColors';
import { useStore } from '@/context/AppStore';
import { TabScreen } from '@/components/Screen';
import { Badge, Body, Card, CheckRow, Chip, EmptyState, fonts, haptic, IconButton, ProgressBar, SectionTitle } from '@/components/ui';
import { addDays, capitalize, eventsOn, formatLongDate, formatShortDate, greeting, newId, todayKey } from '@/lib/date';
import { inspirationFor, INSPIRATION_LABELS } from '@/lib/content';
import { dayProgress, DAY_MODE_LABELS, isDone, isDue, ROUTINE_LABELS } from '@/lib/habits';
import { computePrayerTimes, formatTime, nextPrayer, PRAYER_LABELS, type PrayerName } from '@/lib/prayer';
import { getScheduled, notificationsSupported, type ScheduledInfo } from '@/lib/notifications';
import type { DayMode, Habit, JournalEntry } from '@/lib/types';

export default function Today() {
  const c = useColors();
  const store = useStore();
  const { state } = store;
  const [now, setNow] = useState(new Date());
  const today = todayKey(now);
  const sections = state.settings.dashboardSections;

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(t);
  }, []);

  const mode: DayMode = state.dayModes[today] ?? 'normal';
  const progress = dayProgress(state, today);
  const dueHabits = state.habits.filter((h) => isDue(h, today, mode));
  const inspiration = inspirationFor(today);
  const priorities = state.priorities[today] ?? [];
  const todaysEvents = eventsOn(state.events, today);
  const openTasks = state.tasks.filter((t) => !t.done);
  const members = state.household?.members ?? [];
  const familyEvents = useMemo(() => {
    const list: { key: string; id: string; title: string; day: string }[] = [];
    for (let i = 0; i < 7; i++) {
      const k = addDays(today, i);
      for (const e of eventsOn(state.events, k)) if (e.visibility === 'family') list.push({ key: `${e.id}-${k}`, id: e.id, title: e.title, day: k });
    }
    return list.slice(0, 4);
  }, [state.events, today]);

  return (
    <TabScreen
      eyebrow={`${greeting(now)}, ${state.profile?.name ?? ''}`}
      title={capitalize(formatLongDate(today))}
      right={<IconButton testID="customize-dashboard" icon="sliders" onPress={() => router.push('/settings')} accessibilityLabel="Tilpas" />}
    >
      {sections.quote && (
        <Animated.View entering={FadeInDown.duration(400)}>
          <Card style={{ backgroundColor: c.primary, gap: 10 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={[styles.quoteKind, { color: '#D9E2D6' }]}>{INSPIRATION_LABELS[inspiration.kind].toUpperCase()}</Text>
              <Feather name={inspiration.kind === 'reflection' ? 'feather' : 'book-open'} size={15} color="#D9E2D6" />
            </View>
            <Text style={styles.quote}>{inspiration.text}</Text>
            <Text style={styles.quoteSource}>{inspiration.source}</Text>
            {inspiration.kind !== 'reflection' ? (
              <Text style={styles.quoteNote}>Dansk gengivelse af betydningen — se kilden for den autoriserede ordlyd.</Text>
            ) : null}
          </Card>
        </Animated.View>
      )}

      {sections.priorities && (
        <Section delay={60}>
          <SectionTitle title="Tre vigtigste i dag" />
          <Card style={{ paddingVertical: 8 }}>
            {priorities.map((p) => (
              <CheckRow
                key={p.id}
                testID={`priority-${p.id}`}
                label={p.text}
                checked={p.done}
                onToggle={() => store.setPriorities(today, priorities.map((x) => (x.id === p.id ? { ...x, done: !x.done } : x)))}
                right={
                  <Pressable hitSlop={14} accessibilityRole="button" accessibilityLabel={`Fjern prioriteten ${p.text}`} onPress={() => { haptic('warning'); store.setPriorities(today, priorities.filter((x) => x.id !== p.id)); }}>
                    <Feather name="x" size={16} color={c.mutedForeground} />
                  </Pressable>
                }
              />
            ))}
            {priorities.length < 3 ? (
              <QuickInput
                testID="priority-input"
                placeholder={priorities.length === 0 ? 'Hvad er vigtigst i dag?' : 'Tilføj prioritet'}
                onSubmit={(text) => store.setPriorities(today, [...priorities, { id: newId(), text, done: false }])}
              />
            ) : null}
          </Card>
        </Section>
      )}

      {sections.agenda && (
        <Section delay={100}>
          <SectionTitle title="Dagens aftaler" action="Kalender" onAction={() => router.push('/calendar')} />
          <Card style={{ paddingVertical: todaysEvents.length ? 8 : 4 }}>
            {todaysEvents.length === 0 ? (
              <EmptyState icon="calendar" title="Ingen aftaler i dag" action="Ny begivenhed" onAction={() => router.push({ pathname: '/event/[id]', params: { id: 'new', date: today } })} />
            ) : (
              todaysEvents.map((e) => {
                const cat = state.categories.find((x) => x.id === e.categoryId);
                return (
                  <Pressable key={e.id} onPress={() => router.push({ pathname: '/event/[id]', params: { id: e.id } })} style={({ pressed }) => [styles.eventRow, { opacity: pressed ? 0.6 : 1 }]}>
                    <View style={[styles.eventBar, { backgroundColor: cat?.color ?? c.primary }]} />
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.rowTitle, { color: c.foreground }]}>{e.title}</Text>
                      <Text style={[styles.rowSub, { color: c.mutedForeground }]}>
                        {e.allDay ? 'Hele dagen' : `${e.start}${e.end ? `–${e.end}` : ''}`} · {cat?.name}
                        {e.visibility === 'family' ? ' · Familie' : ''}
                      </Text>
                    </View>
                  </Pressable>
                );
              })
            )}
          </Card>
        </Section>
      )}

      {sections.routine && (
        <Section delay={140}>
          <SectionTitle title="Dagens rutiner" action="Administrer" onAction={() => router.push('/habits')} testID="manage-habits" />
          <Card style={{ gap: 10 }}>
            <View style={styles.modeRow}>
              {(Object.keys(DAY_MODE_LABELS) as DayMode[]).map((m) => (
                <Chip key={m} testID={`mode-${m}`} label={DAY_MODE_LABELS[m]} selected={mode === m} onPress={() => store.setDayMode(today, m)} />
              ))}
            </View>
            {mode !== 'normal' && (
              <Body muted size={13.5}>
                {DAY_MODE_LABELS[mode]}: almindelige vaner er sat på pause i dag og tæller ikke som misset. Pas godt på dig selv.
              </Body>
            )}
            {progress.percent !== null ? (
              <View style={{ gap: 6 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={[styles.rowSub, { color: c.mutedForeground }]}>Gennemførte vaner</Text>
                  <Text style={[styles.rowSub, { color: c.foreground, fontFamily: fonts.semibold }]}>{progress.done} af {progress.due}</Text>
                </View>
                <ProgressBar value={progress.percent} />
                {progress.done === progress.due ? <Body muted size={13}>Alle dagens vaner er gennemført.</Body> : null}
              </View>
            ) : null}
            {dueHabits.length === 0 ? (
              <EmptyState
                icon="sunrise"
                title={state.habits.length === 0 ? 'Ingen vaner endnu' : 'Intet planlagt i dag'}
                text={state.habits.length === 0 ? 'Tilføj en rutine for at komme i gang.' : undefined}
                action={state.habits.length === 0 ? 'Tilføj vane' : undefined}
                onAction={() => router.push({ pathname: '/habit/[id]', params: { id: 'new' } })}
              />
            ) : (
              <HabitGroups habits={dueHabits} done={(h) => isDone(state, h.id, today)} onToggle={(h) => store.toggleHabit(h.id, today)} />
            )}
          </Card>
        </Section>
      )}

      {sections.prayer && <PrayerCard now={now} />}

      {sections.reminders && <RemindersCard />}

      {sections.journal && (
        <Section delay={220}>
          <SectionTitle title="Hurtig dagbog" action="Dagbog" onAction={() => router.push('/journal')} />
          <QuickJournal
            onSave={(body) => {
              const ts = new Date().toISOString();
              const entry: JournalEntry = { id: newId(), date: today, kind: 'entry', title: '', body, tags: [], photos: [], createdAt: ts, updatedAt: ts };
              store.saveJournal(entry);
            }}
          />
        </Section>
      )}

      {sections.tasks && (
        <Section delay={260}>
          <SectionTitle title="Opgaver" action={openTasks.length > 4 ? `Alle (${openTasks.length})` : 'Alle'} onAction={() => router.push('/tasks')} />
          <Card style={{ paddingVertical: 8 }}>
            {openTasks.slice(0, 4).map((t) => (
              <CheckRow key={t.id} testID={`task-${t.id}`} label={t.title} checked={t.done} onToggle={() => store.toggleTask(t.id)} />
            ))}
            <QuickInput testID="task-input" placeholder="Ny opgave" onSubmit={(text) => store.addTask(text)} />
          </Card>
        </Section>
      )}

      {sections.family && (
        <Section delay={300}>
          <SectionTitle title={state.household?.name ?? 'Familie'} action="Familie" onAction={() => router.push('/family')} />
          <Card style={{ gap: 12 }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
              {members.map((m) => (
                <Pressable key={m.id} accessibilityRole="button" accessibilityLabel={m.name} onPress={() => { haptic(); router.push({ pathname: '/member/[id]', params: { id: m.id } }); }} style={({ pressed }) => ({ alignItems: 'center', gap: 4, width: 56, opacity: pressed ? 0.6 : 1 })}>
                  <View style={[styles.avatar, { backgroundColor: m.color }]}>
                    <Text style={styles.avatarText}>{m.name.charAt(0).toUpperCase()}</Text>
                  </View>
                  <Text numberOfLines={1} style={[styles.rowSub, { color: c.foreground }]}>{m.name}</Text>
                </Pressable>
              ))}
            </View>
            {familyEvents.length === 0 ? (
              <Body muted size={13.5}>Ingen fælles familiebegivenheder de næste 7 dage.</Body>
            ) : (
              familyEvents.map((e) => (
                <Pressable key={e.key} accessibilityRole="button" onPress={() => router.push({ pathname: '/event/[id]', params: { id: e.id } })} style={({ pressed }) => ({ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 32, opacity: pressed ? 0.6 : 1 })} hitSlop={6}>
                  <Text style={[styles.rowTitle, { color: c.foreground, flex: 1 }]} numberOfLines={1}>{e.title}</Text>
                  <Text style={[styles.rowSub, { color: c.mutedForeground }]}>{e.day === today ? 'I dag' : capitalize(formatLongDate(e.day).split(' d.')[0])}</Text>
                </Pressable>
              ))
            )}
          </Card>
        </Section>
      )}

      <Body muted size={12} style={{ textAlign: 'center', marginTop: 8 }}>
        Procenter viser gennemførte vaner — ikke din værdi eller din tro.
      </Body>
    </TabScreen>
  );
}

function Section({ children, delay }: { children: React.ReactNode; delay: number }) {
  return <Animated.View entering={FadeInDown.delay(delay).duration(400)}>{children}</Animated.View>;
}

function HabitGroups({ habits, done, onToggle }: { habits: Habit[]; done: (h: Habit) => boolean; onToggle: (h: Habit) => void }) {
  const c = useColors();
  const order: Habit['routine'][] = ['morning', 'day', 'evening', 'weekend', 'holiday'];
  return (
    <View>
      {order.map((r) => {
        const list = habits.filter((h) => h.routine === r);
        if (!list.length) return null;
        return (
          <View key={r} style={{ marginTop: 4 }}>
            <Text style={[styles.groupLabel, { color: c.accent }]}>{ROUTINE_LABELS[r]}</Text>
            {list.map((h) => (
              <CheckRow key={h.id} testID={`habit-${h.id}`} label={h.title} sub={h.reminderTime ? `Kl. ${h.reminderTime}` : undefined} checked={done(h)} onToggle={() => onToggle(h)} />
            ))}
          </View>
        );
      })}
    </View>
  );
}

function QuickInput({ placeholder, onSubmit, testID }: { placeholder: string; onSubmit: (t: string) => void; testID?: string }) {
  const c = useColors();
  const [text, setText] = useState('');
  const submit = () => {
    const t = text.trim();
    if (!t) return;
    haptic('success');
    onSubmit(t);
    setText('');
  };
  return (
    <View style={styles.quickRow}>
      <Feather name="plus" size={18} color={c.accent} />
      <TextInput
        testID={testID}
        value={text}
        onChangeText={setText}
        placeholder={placeholder}
        placeholderTextColor={c.mutedForeground + '99'}
        onSubmitEditing={submit}
        returnKeyType="done"
        style={[styles.quickInput, { color: c.foreground }]}
      />
      {text.trim() ? (
        <Pressable onPress={submit} hitSlop={12} accessibilityRole="button" accessibilityLabel="Tilføj" testID={`${testID}-submit`}>
          <Feather name="arrow-up-circle" size={22} color={c.primary} />
        </Pressable>
      ) : null}
    </View>
  );
}

function QuickJournal({ onSave }: { onSave: (body: string) => void }) {
  const c = useColors();
  const [text, setText] = useState('');
  const [saved, setSaved] = useState(false);
  return (
    <Card style={{ gap: 10 }}>
      <TextInput
        testID="quick-journal"
        value={text}
        onChangeText={(t) => {
          setText(t);
          setSaved(false);
        }}
        placeholder="Hvad fylder i dag?"
        placeholderTextColor={c.mutedForeground + '99'}
        multiline
        style={[styles.journalInput, { color: c.foreground }]}
      />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
          <Feather name="lock" size={12} color={c.mutedForeground} />
          <Text style={[styles.rowSub, { color: saved ? c.secondary : c.mutedForeground }]}>{saved ? 'Gemt i dagbogen' : 'Privat'}</Text>
        </View>
        <Pressable
          testID="quick-journal-save"
          disabled={!text.trim()}
          onPress={() => {
            haptic('success');
            onSave(text.trim());
            setText('');
            setSaved(true);
          }}
          style={({ pressed }) => [styles.smallBtn, { backgroundColor: text.trim() ? c.primary : c.muted, opacity: pressed ? 0.8 : 1 }]}
        >
          <Text style={{ color: text.trim() ? c.primaryForeground : c.mutedForeground, fontFamily: fonts.semibold, fontSize: 13 }}>Gem</Text>
        </Pressable>
      </View>
    </Card>
  );
}

function PrayerCard({ now }: { now: Date }) {
  const c = useColors();
  const { state } = useStore();
  const ps = state.settings.prayer;
  const dayStr = todayKey(now);
  const times = useMemo(() => computePrayerTimes(new Date(now.getFullYear(), now.getMonth(), now.getDate()), ps), [dayStr, ps]); // eslint-disable-line react-hooks/exhaustive-deps
  const next = nextPrayer(times, now);
  const order: PrayerName[] = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];
  return (
    <Section delay={180}>
      <SectionTitle title={`Bedetider · ${ps.city}`} action="Indstil" onAction={() => router.push('/settings')} />
      <Card testID="prayer-card" onPress={() => router.push('/settings')} style={{ gap: 12 }}>
        <View style={styles.prayerGrid}>
          {order.map((p) => {
            const active = p === next;
            return (
              <View key={p} style={[styles.prayerCell, active && { backgroundColor: c.primarySoft }]}>
                <Text style={[styles.prayerName, { color: active ? c.primary : c.mutedForeground }]}>{PRAYER_LABELS[p]}</Text>
                <Text style={[styles.prayerTime, { color: p === 'sunrise' ? c.mutedForeground : c.foreground }]}>{formatTime(times[p])}</Text>
              </View>
            );
          })}
        </View>
        <Body muted size={12}>Beregnede tider kan afvige fra din lokale moské — især om sommeren i Danmark. Følg din lokale kalender, hvis du er i tvivl.</Body>
      </Card>
    </Section>
  );
}

function RemindersCard() {
  const c = useColors();
  const { scheduleVersion, state } = useStore();
  const [list, setList] = useState<ScheduledInfo[] | null>(null);
  useEffect(() => {
    let alive = true;
    getScheduled()
      .then((l) => alive && setList(l))
      .catch(() => alive && setList([]));
    return () => {
      alive = false;
    };
  }, [scheduleVersion]);

  const fmt = (d: Date | null) => {
    if (!d) return '';
    const k = todayKey(d);
    const t = formatTime(d);
    const today = todayKey();
    if (k === today) return `I dag ${t}`;
    if (k === addDays(today, 1)) return `I morgen ${t}`;
    if (k < addDays(today, 7)) return `${capitalize(formatLongDate(k).split(' d.')[0])} ${t}`;
    return `${formatShortDate(k, false)} ${t}`;
  };

  return (
    <Section delay={200}>
      <SectionTitle title="Kommende påmindelser" action="Indstil" onAction={() => router.push('/notifications')} />
      <Card testID="reminders-card" onPress={() => router.push('/notifications')} style={{ gap: 8 }}>
        {!notificationsSupported ? (
          <Body muted size={13.5}>Notifikationer virker kun i appen på din telefon — ikke i browser-forhåndsvisningen.</Body>
        ) : !state.settings.notifications.enabled ? (
          <EmptyState icon="bell-off" title="Notifikationer er slået fra" action="Slå til" onAction={() => router.push('/notifications')} />
        ) : list === null ? (
          <Body muted size={13.5}>Henter planlagte påmindelser...</Body>
        ) : list.length === 0 ? (
          <Body muted size={13.5}>Ingen planlagte påmindelser.</Body>
        ) : (
          list.slice(0, 4).map((n) => (
            <View key={n.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Feather name="bell" size={14} color={c.secondary} />
              <Text style={[styles.rowTitle, { color: c.foreground, flex: 1 }]} numberOfLines={1}>{n.title}</Text>
              <Text style={[styles.rowSub, { color: c.mutedForeground }]}>{fmt(n.fireAt)}</Text>
            </View>
          ))
        )}
        {notificationsSupported && list && list.length > 0 ? <Badge label={`${list.length} planlagt på enheden`} tone="primary" /> : null}
      </Card>
    </Section>
  );
}

const styles = StyleSheet.create({
  quoteKind: { fontFamily: fonts.semibold, fontSize: 11.5, letterSpacing: 1.4 },
  quote: { fontFamily: fonts.serif, fontSize: 19, lineHeight: 28, color: '#FFFFFF' },
  quoteSource: { fontFamily: fonts.medium, fontSize: 13, color: '#D9E2D6' },
  quoteNote: { fontFamily: fonts.regular, fontSize: 11.5, color: '#B9C7B6' },
  eventRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  eventBar: { width: 4, alignSelf: 'stretch', borderRadius: 2 },
  rowTitle: { fontFamily: fonts.medium, fontSize: 15 },
  rowSub: { fontFamily: fonts.regular, fontSize: 13 },
  modeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  groupLabel: { fontFamily: fonts.semibold, fontSize: 12, letterSpacing: 1, marginTop: 6, textTransform: 'uppercase' },
  quickRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  quickInput: { flex: 1, fontFamily: 'Inter_400Regular', fontSize: 15, paddingVertical: 6 },
  journalInput: { fontFamily: 'Lora_500Medium', fontSize: 16, minHeight: 70, textAlignVertical: 'top' },
  smallBtn: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 10 },
  avatar: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#FFFFFF', fontFamily: fonts.semibold, fontSize: 16 },
  prayerGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  prayerCell: { width: '33.33%', paddingVertical: 10, alignItems: 'center', borderRadius: 12, gap: 2 },
  prayerName: { fontFamily: fonts.medium, fontSize: 12.5 },
  prayerTime: { fontFamily: fonts.semibold, fontSize: 18 },
});
