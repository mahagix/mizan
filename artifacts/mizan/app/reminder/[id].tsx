import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useColors } from '@/hooks/useColors';
import { useStore } from '@/context/AppStore';
import { showToast } from '@/lib/toast';
import { DateField, TimeField } from '@/components/pickers';
import { useUnsavedGuard } from '@/hooks/useUnsavedGuard';
import { FormScreen } from '@/components/Screen';
import { confirmAction } from '@/components/confirm';
import { NotificationHint } from '@/components/NotificationHint';
import { Button, Chip, Field, fonts, haptic, ToggleRow } from '@/components/ui';
import { formatDanishDate, isValidHM, newId, parseDanishDate, todayKey } from '@/lib/date';
import type { CustomReminder, ReminderRepeat } from '@/lib/types';

const REPEATS: [ReminderRepeat, string][] = [
  ['once', 'Én gang'],
  ['daily', 'Dagligt'],
  ['weekdays', 'Hverdage'],
  ['weekly', 'Ugentligt'],
];

export default function ReminderEditor() {
  const c = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const store = useStore();
  const existing = store.state.reminders.find((r) => r.id === id);

  const [title, setTitle] = useState(existing?.title ?? '');
  const [time, setTime] = useState(existing?.time ?? '12:00');
  const [repeat, setRepeat] = useState<ReminderRepeat>(existing?.repeat ?? 'once');
  const [date, setDate] = useState(formatDanishDate(existing?.date ?? todayKey()));
  const [enabled, setEnabled] = useState(existing?.enabled ?? true);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const leave = useUnsavedGuard([title, time, repeat, date, enabled]);

  const save = () => {
    const e: Record<string, string> = {};
    const dk = parseDanishDate(date);
    if (!title.trim()) e.title = 'Skriv hvad du vil mindes om.';
    if (!isValidHM(time)) e.time = 'Brug TT:MM.';
    if (!dk) e.date = 'Brug formatet DD.MM.ÅÅÅÅ.';
    setErrors(e);
    if (Object.keys(e).length || !dk) {
      haptic('warning');
      return;
    }
    const r: CustomReminder = {
      id: existing?.id ?? newId(),
      title: title.trim(),
      time,
      repeat,
      date: dk,
      enabled,
      createdAt: existing?.createdAt ?? new Date().toISOString(),
    };
    haptic('success');
    store.saveReminder(r);
    showToast('Påmindelsen er gemt');
    leave();
  };

  return (
    <FormScreen>
      <Field testID="reminder-title" label="Påmindelse" value={title} onChangeText={setTitle} placeholder="Fx Ring til mor" error={errors.title} autoFocus={!existing} />
      <View style={{ gap: 8 }}>
        <Text style={[styles.label, { color: c.mutedForeground }]}>Gentagelse</Text>
        <View style={styles.wrap}>
          {REPEATS.map(([v, l]) => (
            <Chip key={v} label={l} selected={repeat === v} onPress={() => setRepeat(v)} />
          ))}
        </View>
      </View>
      <TimeField testID="reminder-time" label="Tidspunkt" value={time} onChange={setTime} presets={['08:00', '12:00', '18:00', '21:00']} error={errors.time} />
      <DateField label={repeat === 'once' ? 'Dato' : 'Fra og med'} value={date} onChange={setDate} quick={['today', 'tomorrow', 'nextWeek']} error={errors.date} />
      <ToggleRow label="Aktiv" value={enabled} onChange={setEnabled} />
      {enabled ? <NotificationHint /> : null}
      <Button testID="reminder-save" title="Gem" icon="check" onPress={save} />
      {existing ? (
        <Button
          title="Slet påmindelse"
          icon="trash-2"
          variant="ghost"
          onPress={() =>
            confirmAction('Slet påmindelse', 'Påmindelsen slettes permanent.', () => {
              store.deleteReminder(existing.id);
              showToast('Påmindelsen er slettet');
              leave();
            })
          }
        />
      ) : null}
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  label: { fontFamily: fonts.medium, fontSize: 13 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
