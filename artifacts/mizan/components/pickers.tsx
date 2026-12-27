import React, { useState } from 'react';
import { Keyboard, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Feather } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { Chip, Field, fonts, haptic } from '@/components/ui';
import { capitalize, formatDanishDate, formatLongDate, parseDanishDate, toKey } from '@/lib/date';
import { dateFromField, QuickDate, quickDates, timeFromField, timeToField } from '@/lib/pickerValues';

interface Base {
  label: string;
  /** DD.MM.ÅÅÅÅ for dates, TT:MM for times; empty when not set. */
  value: string;
  onChange: (value: string) => void;
  optional?: boolean;
  error?: string | null;
  testID?: string;
}

type Props = Base & { mode: 'date' | 'time'; display: string; chips: { label: string; value: string }[]; fallback: string; maximumDate?: Date };

function PickerField({ mode, label, value, display, onChange, optional, error, testID, chips, fallback, maximumDate }: Props) {
  const c = useColors();
  const [open, setOpen] = useState(false);

  // The native picker does not exist in the browser preview.
  if (Platform.OS === 'web') {
    return (
      <Field testID={testID} label={label} value={value} onChangeText={onChange} error={error} placeholder={mode === 'date' ? 'DD.MM.ÅÅÅÅ' : 'TT:MM'} maxLength={mode === 'date' ? 10 : 5} />
    );
  }

  const picked = mode === 'date' ? dateFromField(value) : timeFromField(value, fallback);
  const commit = (d: Date) => onChange(mode === 'date' ? formatDanishDate(toKey(d)) : timeToField(d));
  const toggle = () => {
    haptic();
    Keyboard.dismiss();
    // Opening an empty field selects the highlighted value, so it can be kept as is.
    if (!open && !value) onChange(fallback);
    setOpen(!open);
  };

  return (
    <View style={{ gap: 6 }}>
      <Text style={[styles.label, { color: c.mutedForeground }]}>{label}</Text>
      <Pressable
        testID={testID}
        onPress={toggle}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${display || 'ikke valgt'}`}
        accessibilityState={{ expanded: open }}
        style={({ pressed }) => [styles.button, { backgroundColor: c.card, borderColor: error ? c.destructive : open ? c.primary : c.border, opacity: pressed ? 0.7 : 1 }]}
      >
        <Feather name={mode === 'date' ? 'calendar' : 'clock'} size={17} color={c.primary} />
        <Text style={[styles.value, { color: display ? c.foreground : c.mutedForeground }]} numberOfLines={1}>{display || 'Vælg'}</Text>
      </Pressable>
      {error ? <Text style={[styles.error, { color: c.destructive }]}>{error}</Text> : null}
      {open ? (
        <View style={[styles.panel, { backgroundColor: c.card, borderColor: c.border }]}>
          {chips.length > 0 ? (
            <View style={styles.chips}>
              {chips.map((q) => (
                <Chip key={q.label} label={q.label} selected={value === q.value} onPress={() => onChange(q.value)} />
              ))}
            </View>
          ) : null}
          <DateTimePicker
            mode={mode}
            value={picked}
            display={Platform.OS === 'ios' ? (mode === 'date' ? 'inline' : 'spinner') : 'default'}
            locale="da-DK"
            is24Hour
            firstDayOfWeek={1}
            maximumDate={maximumDate}
            accentColor={c.primary}
            textColor={c.foreground}
            themeVariant="light"
            onValueChange={(_, d) => {
              if (Platform.OS !== 'ios') setOpen(false);
              commit(d);
            }}
            onDismiss={() => setOpen(false)}
          />
          <View style={styles.actions}>
            {optional ? (
              <Pressable accessibilityRole="button" onPress={() => { onChange(''); setOpen(false); }} style={styles.action}>
                <Text style={[styles.actionText, { color: c.mutedForeground }]}>Fjern</Text>
              </Pressable>
            ) : <View />}
            <Pressable accessibilityRole="button" onPress={toggle} style={styles.action}>
              <Text style={[styles.actionText, { color: c.primary }]}>Færdig</Text>
            </Pressable>
          </View>
        </View>
      ) : null}
    </View>
  );
}

export function DateField({ quick = [], maximumDate, fallback, ...props }: Base & { quick?: QuickDate[]; maximumDate?: Date; fallback?: string }) {
  const key = parseDanishDate(props.value);
  const display = key ? `${capitalize(formatLongDate(key))} ${key.slice(0, 4)}` : '';
  return <PickerField {...props} mode="date" display={display} chips={quickDates(quick)} fallback={fallback ?? formatDanishDate(toKey(new Date()))} maximumDate={maximumDate} />;
}

export function TimeField({ presets = [], fallback = '12:00', ...props }: Base & { presets?: string[]; fallback?: string }) {
  return <PickerField {...props} mode="time" display={props.value} chips={presets.map((p) => ({ label: p, value: p }))} fallback={fallback} />;
}

const styles = StyleSheet.create({
  label: { fontFamily: fonts.medium, fontSize: 13 },
  button: { minHeight: 48, borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 10 },
  value: { flex: 1, fontFamily: fonts.medium, fontSize: 15 },
  error: { fontFamily: fonts.regular, fontSize: 12.5 },
  panel: { borderWidth: 1, borderRadius: 14, padding: 10, gap: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  actions: { flexDirection: 'row', justifyContent: 'space-between' },
  action: { minHeight: 44, paddingHorizontal: 10, justifyContent: 'center' },
  actionText: { fontFamily: fonts.semibold, fontSize: 15 },
});
