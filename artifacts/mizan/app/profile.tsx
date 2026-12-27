import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useColors } from '@/hooks/useColors';
import { useStore } from '@/context/AppStore';
import { showToast } from '@/lib/toast';
import { TimeField } from '@/components/pickers';
import { useUnsavedGuard } from '@/hooks/useUnsavedGuard';
import { FormScreen } from '@/components/Screen';
import { Button, Chip, Field, fonts, haptic, Segmented } from '@/components/ui';
import { DA_WEEKDAYS_SHORT, isValidHM } from '@/lib/date';
import { VALUE_SUGGESTIONS } from '@/lib/defaults';
import type { CoachingStyle, ReminderFrequency } from '@/lib/types';

export default function ProfileScreen() {
  const c = useColors();
  const store = useStore();
  const p = store.state.profile!;
  const [name, setName] = useState(p.name);
  const [values, setValues] = useState<string[]>(p.values);
  const [customValue, setCustomValue] = useState('');
  const [ambitions, setAmbitions] = useState(p.ambitions);
  const [wakeTime, setWakeTime] = useState(p.wakeTime ?? '');
  const [sleepTime, setSleepTime] = useState(p.sleepTime ?? '');
  const [workStart, setWorkStart] = useState(p.workStart ?? '');
  const [workEnd, setWorkEnd] = useState(p.workEnd ?? '');
  const [workDays, setWorkDays] = useState<number[]>(p.workDays);
  const [familyResp, setFamilyResp] = useState(p.familyResponsibilities);
  const [spiritual, setSpiritual] = useState(p.spiritualGoals);
  const [fitness, setFitness] = useState(p.fitnessGoals);
  const [finance, setFinance] = useState(p.financialGoals);
  const [education, setEducation] = useState(p.educationGoals);
  const [freq, setFreq] = useState<ReminderFrequency>(p.reminderFrequency);
  const [style, setStyle] = useState<CoachingStyle>(p.coachingStyle);
  const [error, setError] = useState<string | null>(null);

  const leave = useUnsavedGuard([name, values, customValue, ambitions, wakeTime, sleepTime, workStart, workEnd, workDays, familyResp, spiritual, fitness, finance, education, freq, style]);

  const save = () => {
    if (!name.trim()) return setError('Navn må ikke være tomt.');
    for (const t of [wakeTime, sleepTime, workStart, workEnd]) if (t && !isValidHM(t)) return setError('Tider skal være i formatet TT:MM.');
    setError(null);
    store.updateProfile({
      name: name.trim(),
      values,
      ambitions,
      wakeTime: wakeTime || undefined,
      sleepTime: sleepTime || undefined,
      workStart: workStart || undefined,
      workEnd: workEnd || undefined,
      workDays,
      familyResponsibilities: familyResp,
      spiritualGoals: spiritual,
      fitnessGoals: fitness,
      financialGoals: finance,
      educationGoals: education,
      reminderFrequency: freq,
      coachingStyle: style,
    });
    const self = store.state.household?.members.find((m) => m.id === p.memberId);
    if (self && self.name !== name.trim()) store.saveMember({ ...self, name: name.trim() });
    haptic('success');
    showToast('Profilen er gemt');
    leave();
  };

  const allValues = [...VALUE_SUGGESTIONS, ...values.filter((v) => !VALUE_SUGGESTIONS.includes(v))];
  const time = (label: string, v: string, set: (s: string) => void, fallback: string) => (
    <TimeField label={label} value={v} onChange={set} optional fallback={fallback} />
  );

  return (
    <FormScreen>
      <Field testID="profile-name" label="Navn" value={name} onChangeText={setName} />
      <Text style={[styles.label, { color: c.mutedForeground }]}>Værdier</Text>
      <View style={styles.wrap}>
        {allValues.map((v) => (
          <Chip key={v} label={v} selected={values.includes(v)} onPress={() => setValues(values.includes(v) ? values.filter((x) => x !== v) : [...values, v])} />
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-end' }}>
        <View style={{ flex: 1 }}><Field label="Egen værdi" value={customValue} onChangeText={setCustomValue} /></View>
        <Button title="Tilføj" variant="secondary" disabled={!customValue.trim()} onPress={() => { if (!values.includes(customValue.trim())) setValues([...values, customValue.trim()]); setCustomValue(''); }} />
      </View>
      <Field label="Langsigtede ambitioner" value={ambitions} onChangeText={setAmbitions} multiline />
      {time('Står op', wakeTime, setWakeTime, '06:30')}
      {time('Går i seng', sleepTime, setSleepTime, '22:30')}
      {time('Arbejde fra', workStart, setWorkStart, '08:00')}
      {time('Arbejde til', workEnd, setWorkEnd, '16:00')}
      <Text style={[styles.label, { color: c.mutedForeground }]}>Arbejdsdage</Text>
      <View style={styles.wrap}>
        {DA_WEEKDAYS_SHORT.map((d, i) => (
          <Chip key={d} label={d} selected={workDays.includes(i + 1)} onPress={() => setWorkDays(workDays.includes(i + 1) ? workDays.filter((x) => x !== i + 1) : [...workDays, i + 1].sort())} />
        ))}
      </View>
      <Field label="Ansvar i familien" value={familyResp} onChangeText={setFamilyResp} multiline />
      <Field label="Åndelige mål" value={spiritual} onChangeText={setSpiritual} multiline />
      <Field label="Træning og sundhed" value={fitness} onChangeText={setFitness} multiline />
      <Field label="Økonomi" value={finance} onChangeText={setFinance} multiline />
      <Field label="Uddannelse og karriere" value={education} onChangeText={setEducation} multiline />
      <Text style={[styles.label, { color: c.mutedForeground }]}>Påmindelser</Text>
      <Segmented options={[{ value: 'minimal', label: 'Få' }, { value: 'balanced', label: 'Afbalanceret' }, { value: 'frequent', label: 'Flere' }]} value={freq} onChange={setFreq} />
      <Text style={[styles.label, { color: c.mutedForeground }]}>Vejledningsstil</Text>
      <Segmented options={[{ value: 'gentle', label: 'Blid' }, { value: 'balanced', label: 'Afbalanceret' }, { value: 'direct', label: 'Direkte' }]} value={style} onChange={setStyle} />
      {error ? <Text style={{ color: c.destructive, fontFamily: fonts.regular }}>{error}</Text> : null}
      <Button testID="profile-save" title="Gem profil" icon="check" onPress={save} />
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  label: { fontFamily: fonts.medium, fontSize: 13 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
