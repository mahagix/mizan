import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { shiftEnd } from '@/lib/pickerValues';
import { confirmAction } from '@/components/confirm';
import { NotificationHint } from '@/components/NotificationHint';
import { useLocalSearchParams } from 'expo-router';
import { useColors } from '@/hooks/useColors';
import { useStore } from '@/context/AppStore';
import { showToast } from '@/lib/toast';
import { DateField, TimeField } from '@/components/pickers';
import { useUnsavedGuard } from '@/hooks/useUnsavedGuard';
import { FormScreen } from '@/components/Screen';
import { Button, Chip, Field, fonts, haptic, Segmented, ToggleRow } from '@/components/ui';
import { formatDanishDate, hmToMinutes, isValidHM, newId, parseDanishDate, todayKey } from '@/lib/date';
import type { CalendarEvent, Recurrence, Visibility } from '@/lib/types';

const REMINDERS: { label: string; value: number | undefined }[] = [
  { label: 'Ingen', value: undefined },
  { label: 'Ved start', value: 0 },
  { label: '10 min', value: 10 },
  { label: '30 min', value: 30 },
  { label: '1 time', value: 60 },
  { label: '1 dag', value: 1440 },
];

const CUSTOM_COLORS = ['#4F7B74', '#8A6E5A', '#6C6A9A', '#C08A6B', '#5B7086'];

export default function EventEditor() {
  const c = useColors();
  const params = useLocalSearchParams<{ id: string; date?: string }>();
  const store = useStore();
  const { state } = store;
  const existing = state.events.find((e) => e.id === params.id);
  const selfId = state.profile?.memberId ?? 'self';

  const [title, setTitle] = useState(existing?.title ?? '');
  const [categoryId, setCategoryId] = useState(existing?.categoryId ?? 'cat-appointment');
  const [date, setDate] = useState(formatDanishDate(existing?.date ?? params.date ?? todayKey()));
  const [allDay, setAllDay] = useState(existing?.allDay ?? false);
  const [start, setStart] = useState(existing?.start ?? '09:00');
  const [end, setEnd] = useState(existing?.end ?? '10:00');
  const [recurrence, setRecurrence] = useState<Recurrence>(existing?.recurrence ?? 'none');
  const [reminder, setReminder] = useState<number | undefined>(existing ? existing.reminderMinutes : 30);
  const [visibility, setVisibility] = useState<Visibility>(existing?.visibility ?? 'private');
  const [memberIds, setMemberIds] = useState<string[]>(existing?.memberIds ?? []);
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [newCat, setNewCat] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const leave = useUnsavedGuard([title, categoryId, date, allDay, start, end, recurrence, reminder, visibility, memberIds, notes]);

  const save = () => {
    const e: Record<string, string> = {};
    const dateKey = parseDanishDate(date);
    if (!title.trim()) e.title = 'Giv begivenheden en titel.';
    if (!dateKey) e.date = 'Brug formatet DD.MM.ÅÅÅÅ.';
    if (!allDay) {
      if (!isValidHM(start)) e.start = 'Brug TT:MM.';
      if (end && !isValidHM(end)) e.end = 'Brug TT:MM.';
      else if (end && isValidHM(start) && hmToMinutes(end) <= hmToMinutes(start)) e.end = 'Slut skal være efter start.';
    }
    setErrors(e);
    if (Object.keys(e).length || !dateKey) {
      haptic('warning');
      return;
    }
    const ev: CalendarEvent = {
      id: existing?.id ?? newId(),
      title: title.trim(),
      categoryId,
      date: dateKey,
      allDay,
      start: allDay ? undefined : start,
      end: allDay ? undefined : end || undefined,
      recurrence,
      reminderMinutes: reminder,
      visibility,
      memberIds: visibility === 'family' ? memberIds : [],
      notes: notes.trim(),
      ownerId: existing?.ownerId ?? selfId,
      createdAt: existing?.createdAt ?? new Date().toISOString(),
    };
    haptic('success');
    store.saveEvent(ev);
    showToast('Begivenheden er gemt');
    leave();
  };

  const remove = () =>
    confirmAction('Slet begivenhed', existing?.recurrence !== 'none' ? 'Alle gentagelser slettes.' : 'Begivenheden slettes permanent.', () => {
      if (existing) store.deleteEvent(existing.id);
      showToast('Begivenheden er slettet');
      leave();
    });

  return (
    <FormScreen>
      <Field testID="event-title" label="Titel" value={title} onChangeText={setTitle} placeholder="Fx Forældremøde" error={errors.title} autoFocus={!existing} />

      <View style={{ gap: 8 }}>
        <Text style={[styles.label, { color: c.mutedForeground }]}>Kategori</Text>
        <View style={styles.wrap}>
          {state.categories.map((cat) => (
            <Chip key={cat.id} label={cat.name} color={cat.color} selected={categoryId === cat.id} onPress={() => setCategoryId(cat.id)} />
          ))}
        </View>
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-end' }}>
          <View style={{ flex: 1 }}>
            <Field label="Ny kategori" value={newCat} onChangeText={setNewCat} placeholder="Fx Moské" />
          </View>
          <Button
            title="Tilføj"
            variant="secondary"
            disabled={!newCat.trim()}
            onPress={() => {
              store.addCategory(newCat.trim(), CUSTOM_COLORS[state.categories.length % CUSTOM_COLORS.length]);
              setNewCat('');
            }}
          />
        </View>
      </View>

      <DateField testID="event-date" label="Dato" value={date} onChange={setDate} quick={['today', 'tomorrow', 'nextWeek']} error={errors.date} />
      <ToggleRow label="Hele dagen" value={allDay} onChange={setAllDay} testID="event-allday" />
      {!allDay && (
        <View style={{ gap: 12 }}>
          <View>
            <TimeField testID="event-start" label="Start" value={start} onChange={(v) => { setEnd((e) => shiftEnd(start, v, e)); setStart(v); }} fallback="09:00" error={errors.start} />
          </View>
          <View>
            <TimeField testID="event-end" label="Slut" value={end} onChange={setEnd} optional fallback="10:00" error={errors.end} />
          </View>
        </View>
      )}

      <View style={{ gap: 8 }}>
        <Text style={[styles.label, { color: c.mutedForeground }]}>Gentagelse</Text>
        <View style={styles.wrap}>
          {([['none', 'Ingen'], ['daily', 'Dagligt'], ['weekly', 'Ugentligt'], ['monthly', 'Månedligt'], ['yearly', 'Årligt']] as [Recurrence, string][]).map(([v, l]) => (
            <Chip key={v} label={l} selected={recurrence === v} onPress={() => setRecurrence(v)} />
          ))}
        </View>
      </View>

      <View style={{ gap: 8 }}>
        <Text style={[styles.label, { color: c.mutedForeground }]}>Påmindelse</Text>
        <View style={styles.wrap}>
          {REMINDERS.map((r) => (
            <Chip key={r.label} label={r.label} selected={reminder === r.value} onPress={() => setReminder(r.value)} />
          ))}
        </View>
        {reminder !== undefined ? <NotificationHint /> : null}
      </View>

      <View style={{ gap: 8 }}>
        <Text style={[styles.label, { color: c.mutedForeground }]}>Synlighed</Text>
        <Segmented options={[{ value: 'private', label: 'Privat' }, { value: 'family', label: 'Familie' }]} value={visibility} onChange={setVisibility} />
        {visibility === 'family' && (
          <View style={styles.wrap}>
            {(state.household?.members ?? []).map((m) => (
              <Chip key={m.id} label={m.name} color={m.color} selected={memberIds.includes(m.id)} onPress={() => setMemberIds(memberIds.includes(m.id) ? memberIds.filter((x) => x !== m.id) : [...memberIds, m.id])} />
            ))}
          </View>
        )}
      </View>

      <Field label="Noter" value={notes} onChangeText={setNotes} multiline placeholder="Valgfrit" />

      <Button testID="event-save" title={existing ? 'Gem ændringer' : 'Opret begivenhed'} icon="check" onPress={save} />
      {existing ? <Button testID="event-delete" title="Slet" icon="trash-2" variant="ghost" onPress={remove} /> : null}
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  label: { fontFamily: fonts.medium, fontSize: 13 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
