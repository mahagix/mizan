import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useColors } from '@/hooks/useColors';
import { useStore } from '@/context/AppStore';
import { showToast } from '@/lib/toast';
import { TimeField } from '@/components/pickers';
import { useUnsavedGuard } from '@/hooks/useUnsavedGuard';
import { FormScreen } from '@/components/Screen';
import { confirmAction } from '@/components/confirm';
import { NotificationHint } from '@/components/NotificationHint';
import { Button, Chip, Field, fonts, haptic, ToggleRow } from '@/components/ui';
import { DA_WEEKDAYS_SHORT, isValidHM, newId } from '@/lib/date';
import { HABIT_TEMPLATES } from '@/lib/defaults';
import { ROUTINE_LABELS } from '@/lib/habits';
import type { Habit, RoutineSlot } from '@/lib/types';

export default function HabitEditor() {
  const c = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const store = useStore();
  const existing = store.state.habits.find((h) => h.id === id);

  const [title, setTitle] = useState(existing?.title ?? '');
  const [routine, setRoutine] = useState<RoutineSlot>(existing?.routine ?? 'morning');
  const [days, setDays] = useState<number[]>(existing?.days ?? []);
  const [hasReminder, setHasReminder] = useState(!!existing?.reminderTime);
  const [reminderTime, setReminderTime] = useState(existing?.reminderTime ?? '07:00');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const leave = useUnsavedGuard([title, routine, days, hasReminder, reminderTime]);

  const unusedTemplates = HABIT_TEMPLATES.filter((t) => !store.state.habits.some((h) => h.title === t.title));

  const save = () => {
    const e: Record<string, string> = {};
    if (!title.trim()) e.title = 'Giv vanen et navn.';
    if (hasReminder && !isValidHM(reminderTime)) e.time = 'Brug TT:MM.';
    setErrors(e);
    if (Object.keys(e).length) {
      haptic('warning');
      return;
    }
    const h: Habit = {
      id: existing?.id ?? newId(),
      title: title.trim(),
      routine,
      days: days.slice().sort(),
      reminderTime: hasReminder ? reminderTime : undefined,
      archived: existing?.archived ?? false,
      createdAt: existing?.createdAt ?? new Date().toISOString(),
    };
    haptic('success');
    store.saveHabit(h);
    showToast('Vanen er gemt');
    leave();
  };

  return (
    <FormScreen>
      <Field testID="habit-title" label="Vane" value={title} onChangeText={setTitle} placeholder="Fx Gå en tur efter maghrib" error={errors.title} autoFocus={!existing} />
      {!existing && unusedTemplates.length > 0 && (
        <View style={{ gap: 8 }}>
          <Text style={[styles.label, { color: c.mutedForeground }]}>Skabeloner</Text>
          <View style={styles.wrap}>
            {unusedTemplates.map((t) => (
              <Chip key={t.title} label={t.title} selected={title === t.title} onPress={() => { setTitle(t.title); setRoutine(t.routine); }} />
            ))}
          </View>
        </View>
      )}
      <View style={{ gap: 8 }}>
        <Text style={[styles.label, { color: c.mutedForeground }]}>Rutine</Text>
        <View style={styles.wrap}>
          {(Object.keys(ROUTINE_LABELS) as RoutineSlot[]).map((r) => (
            <Chip key={r} label={ROUTINE_LABELS[r]} selected={routine === r} onPress={() => setRoutine(r)} />
          ))}
        </View>
        {routine === 'holiday' ? <Text style={[styles.hint, { color: c.mutedForeground }]}>Ferierutiner vises kun på dage, du har markeret som ferie.</Text> : null}
        {routine === 'weekend' ? <Text style={[styles.hint, { color: c.mutedForeground }]}>Weekendrutiner vises lørdag og søndag, medmindre du vælger andre dage.</Text> : null}
      </View>
      <View style={{ gap: 8 }}>
        <Text style={[styles.label, { color: c.mutedForeground }]}>Dage {days.length === 0 ? '(hver dag)' : ''}</Text>
        <View style={styles.wrap}>
          {DA_WEEKDAYS_SHORT.map((d, i) => (
            <Chip key={d} label={d} selected={days.includes(i + 1)} onPress={() => setDays(days.includes(i + 1) ? days.filter((x) => x !== i + 1) : [...days, i + 1])} />
          ))}
        </View>
      </View>
      <ToggleRow label="Påmindelse" sub="Sendes kun, hvis vanen ikke er gennemført" value={hasReminder} onChange={setHasReminder} testID="habit-reminder" />
      {hasReminder && <NotificationHint />}
      {hasReminder && <TimeField label="Tidspunkt" value={reminderTime} onChange={setReminderTime} presets={['07:00', '12:00', '18:00', '21:00']} fallback="07:00" error={errors.time} />}

      <Button testID="habit-save" title={existing ? 'Gem ændringer' : 'Opret vane'} icon="check" onPress={save} />
      {existing ? (
        <>
          <Button
            title={existing.archived ? 'Gendan vane' : 'Arkiver (behold historik)'}
            icon={existing.archived ? 'rotate-ccw' : 'archive'}
            variant="secondary"
            onPress={() => {
              store.saveHabit({ ...existing, archived: !existing.archived });
              leave();
            }}
          />
          <Button
            title="Slet vane og historik"
            icon="trash-2"
            variant="ghost"
            onPress={() =>
              confirmAction('Slet vane', 'Vanen og al dens historik slettes permanent.', () => {
                store.deleteHabit(existing.id);
                showToast('Vanen er slettet');
                leave();
              })
            }
          />
        </>
      ) : null}
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  label: { fontFamily: fonts.medium, fontSize: 13 },
  hint: { fontFamily: fonts.regular, fontSize: 12.5 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
