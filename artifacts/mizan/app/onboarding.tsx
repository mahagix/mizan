import React, { useMemo, useState } from 'react';
import { Image, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import Animated, { FadeInRight } from 'react-native-reanimated';
import { useColors } from '@/hooks/useColors';
import { useStore } from '@/context/AppStore';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { Body, Button, Card, Chip, Field, fonts, haptic, Segmented } from '@/components/ui';
import { generateLifePlan, habitsFromTemplates, HABIT_TEMPLATES, MEMBER_COLORS, VALUE_SUGGESTIONS } from '@/lib/defaults';
import { DA_WEEKDAYS_SHORT, isValidHM, newId } from '@/lib/date';
import { useRestoreBackup } from '@/components/useRestoreBackup';
import { TimeField } from '@/components/pickers';
import type { CoachingStyle, HouseholdMember, MemberRole, Profile, ReminderFrequency } from '@/lib/types';

const STEPS = ['welcome', 'name', 'values', 'ambitions', 'rhythm', 'family', 'goals', 'habits', 'preferences', 'plan'] as const;
type Step = (typeof STEPS)[number];

const DEFAULT_HABITS = ['Bed til tiden', 'Læs Koranen', 'Drik vand', 'Gennemgå dagens prioriteter', 'Kvalitetstid med familien', 'Skriv i dagbogen', 'Gå i seng til tiden'];

export default function Onboarding() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { completeOnboarding } = useStore();
  const restoreBackup = useRestoreBackup();
  const [stepIdx, setStepIdx] = useState(0);
  const step: Step = STEPS[stepIdx];

  const [name, setName] = useState('');
  const [householdName, setHouseholdName] = useState('');
  const [values, setValues] = useState<string[]>([]);
  const [customValue, setCustomValue] = useState('');
  const [ambitions, setAmbitions] = useState('');
  const [wakeTime, setWakeTime] = useState('06:30');
  const [sleepTime, setSleepTime] = useState('22:30');
  const [workStart, setWorkStart] = useState('08:00');
  const [workEnd, setWorkEnd] = useState('16:00');
  const [workDays, setWorkDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [familyResp, setFamilyResp] = useState('');
  const [members, setMembers] = useState<{ id: string; name: string; role: MemberRole }[]>([]);
  const [memberName, setMemberName] = useState('');
  const [memberRole, setMemberRole] = useState<MemberRole>('adult');
  const [fitness, setFitness] = useState('');
  const [finance, setFinance] = useState('');
  const [education, setEducation] = useState('');
  const [spiritual, setSpiritual] = useState('');
  const [habitTitles, setHabitTitles] = useState<string[]>(DEFAULT_HABITS);
  const [reminderFrequency, setReminderFrequency] = useState<ReminderFrequency>('balanced');
  const [coachingStyle, setCoachingStyle] = useState<CoachingStyle>('balanced');
  const [error, setError] = useState<string | null>(null);

  const profile: Profile = useMemo(
    () => ({
      memberId: 'self',
      name: name.trim(),
      values,
      ambitions,
      wakeTime: isValidHM(wakeTime) ? wakeTime : undefined,
      sleepTime: isValidHM(sleepTime) ? sleepTime : undefined,
      workStart: isValidHM(workStart) ? workStart : undefined,
      workEnd: isValidHM(workEnd) ? workEnd : undefined,
      workDays,
      familyResponsibilities: familyResp,
      fitnessGoals: fitness,
      financialGoals: finance,
      educationGoals: education,
      spiritualGoals: spiritual,
      reminderFrequency,
      coachingStyle,
      createdAt: new Date().toISOString(),
    }),
    [name, values, ambitions, wakeTime, sleepTime, workStart, workEnd, workDays, familyResp, fitness, finance, education, spiritual, reminderFrequency, coachingStyle],
  );
  const plan = useMemo(() => generateLifePlan(profile), [profile]);

  const validate = (): boolean => {
    if (step === 'name' && !name.trim()) {
      setError('Skriv dit navn for at fortsætte.');
      return false;
    }
    if (step === 'rhythm') {
      for (const t of [wakeTime, sleepTime, workStart, workEnd]) {
        if (t && !isValidHM(t)) {
          setError('Brug formatet TT:MM, fx 06:30.');
          return false;
        }
      }
    }
    setError(null);
    return true;
  };

  const next = () => {
    if (!validate()) return;
    if (stepIdx < STEPS.length - 1) setStepIdx(stepIdx + 1);
  };
  const back = () => {
    setError(null);
    if (stepIdx > 0) setStepIdx(stepIdx - 1);
  };
  const skip = () => {
    setError(null);
    setStepIdx(Math.min(stepIdx + 1, STEPS.length - 1));
  };

  const finish = () => {
    const selfId = newId();
    const self: HouseholdMember = { id: selfId, name: profile.name, role: 'adult', color: MEMBER_COLORS[0] };
    const others: HouseholdMember[] = members.map((m, i) => ({
      id: m.id,
      name: m.name,
      role: m.role,
      managedBy: m.role === 'child' ? selfId : undefined,
      color: MEMBER_COLORS[(i + 1) % MEMBER_COLORS.length],
    }));
    haptic('success');
    completeOnboarding({
      profile: { ...profile, memberId: selfId },
      householdName: householdName.trim() || `Familien ${profile.name}`,
      members: [self, ...others],
      habits: habitsFromTemplates(habitTitles),
      lifePlan: plan,
    });
    router.replace('/');
  };

  const toggle = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const optional = step !== 'welcome' && step !== 'name' && step !== 'plan';
  const top = Platform.OS === 'web' ? 67 : insets.top;

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <View style={[styles.topBar, { paddingTop: top + 8 }]}>
        {stepIdx > 0 ? (
          <Pressable testID="onb-back" onPress={back} hitSlop={14} accessibilityRole="button" accessibilityLabel="Tilbage">
            <Feather name="arrow-left" size={22} color={c.primary} />
          </Pressable>
        ) : (
          <View style={{ width: 22 }} />
        )}
        <View style={styles.dots}>
          {STEPS.map((s, i) => (
            <View key={s} style={[styles.dot, { backgroundColor: i <= stepIdx ? c.primary : c.border, width: i === stepIdx ? 18 : 6 }]} />
          ))}
        </View>
        {optional ? (
          <Pressable testID="onb-skip" onPress={skip} hitSlop={12}>
            <Text style={[styles.skip, { color: c.mutedForeground }]}>Spring over</Text>
          </Pressable>
        ) : (
          <View style={{ width: 60 }} />
        )}
      </View>

      <KeyboardAwareScrollViewCompat contentContainerStyle={{ padding: 24, paddingBottom: 40, gap: 18 }} bottomOffset={24}>
        <Animated.View key={step} entering={FadeInRight.duration(280)} style={{ gap: 18 }}>
          {step === 'welcome' && (
            <View style={{ alignItems: 'center', gap: 14, paddingTop: 30 }}>
              <Image source={require('@/assets/images/icon.png')} style={styles.icon} />
              <Text style={[styles.brand, { color: c.foreground }]}>MIZAN</Text>
              <Text style={[styles.tagline, { color: c.secondary }]}>Tro · Disciplin · Balance</Text>
              <Body muted style={{ textAlign: 'center', marginTop: 8 }}>
                Et roligt sted til at planlægge dagen, pleje gode vaner og holde familien samlet — med troen som fundament.
              </Body>
              <Card style={{ marginTop: 16, width: '100%', gap: 6 }}>
                <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                  <Feather name="smartphone" size={16} color={c.primary} />
                  <Text style={[styles.cardTitle, { color: c.foreground }]}>Lokal tilstand</Text>
                </View>
                <Body muted size={13.5}>
                  Dine data gemmes kun på denne enhed. Konto og synkronisering mellem familiemedlemmer kommer senere.
                </Body>
              </Card>
            </View>
          )}

          {step === 'name' && (
            <>
              <Heading title="Hvad hedder du?" sub="Vi bruger dit navn til at hilse på dig." />
              <Field testID="onb-name" label="Dit navn" value={name} onChangeText={setName} placeholder="Fx Ahmad" autoFocus error={error} returnKeyType="next" />
              <Field testID="onb-household" label="Husstandens navn (valgfrit)" value={householdName} onChangeText={setHouseholdName} placeholder={`Familien ${name || '...'}`} />
            </>
          )}

          {step === 'values' && (
            <>
              <Heading title="Dine værdier" sub="Vælg dem, der betyder mest for dig. Du kan altid ændre dem." />
              <View style={styles.wrap}>
                {[...VALUE_SUGGESTIONS, ...values.filter((v) => !VALUE_SUGGESTIONS.includes(v))].map((v) => (
                  <Chip key={v} label={v} selected={values.includes(v)} onPress={() => setValues(toggle(values, v))} />
                ))}
              </View>
              <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-end' }}>
                <View style={{ flex: 1 }}>
                  <Field label="Egen værdi" value={customValue} onChangeText={setCustomValue} placeholder="Skriv en værdi" />
                </View>
                <Button
                  title="Tilføj"
                  variant="secondary"
                  disabled={!customValue.trim()}
                  onPress={() => {
                    const v = customValue.trim();
                    if (v && !values.includes(v)) setValues([...values, v]);
                    setCustomValue('');
                  }}
                />
              </View>
            </>
          )}

          {step === 'ambitions' && (
            <>
              <Heading title="Langsigtede ambitioner" sub="Hvor vil du gerne være om fem eller ti år? Skriv én ambition pr. linje." />
              <Field label="Ambitioner" value={ambitions} onChangeText={setAmbitions} multiline placeholder={'Være en nærværende far\nEje vores eget hjem'} />
            </>
          )}

          {step === 'rhythm' && (
            <>
              <Heading title="Din dagsrytme" sub="Søvn og arbejdstider hjælper med at planlægge realistisk." />
              <TimeField label="Står op" value={wakeTime} onChange={setWakeTime} optional fallback="06:30" />
              <TimeField label="Går i seng" value={sleepTime} onChange={setSleepTime} optional fallback="22:30" />
              <TimeField label="Arbejde fra" value={workStart} onChange={setWorkStart} optional fallback="08:00" />
              <TimeField label="Arbejde til" value={workEnd} onChange={setWorkEnd} optional fallback="16:00" />
              <Text style={[styles.label, { color: c.mutedForeground }]}>Arbejdsdage</Text>
              <View style={styles.wrap}>
                {DA_WEEKDAYS_SHORT.map((d, i) => (
                  <Chip key={d} label={d} selected={workDays.includes(i + 1)} onPress={() => setWorkDays(workDays.includes(i + 1) ? workDays.filter((x) => x !== i + 1) : [...workDays, i + 1].sort())} />
                ))}
              </View>
              {error ? <Text style={{ color: c.destructive, fontFamily: fonts.regular }}>{error}</Text> : null}
            </>
          )}

          {step === 'family' && (
            <>
              <Heading title="Familie og ansvar" sub="Tilføj din husstand. Børneprofiler styres af dig og kræver ingen konto." />
              <Field label="Dit ansvar i familien" value={familyResp} onChangeText={setFamilyResp} multiline placeholder={'Hente børn mandag og onsdag\nIndkøb i weekenden'} />
              {members.map((m) => (
                <Card key={m.id} style={styles.memberRow}>
                  <Feather name={m.role === 'child' ? 'smile' : 'user'} size={18} color={c.primary} />
                  <Text style={[styles.cardTitle, { flex: 1, color: c.foreground }]}>{m.name}</Text>
                  <Text style={{ color: c.mutedForeground, fontFamily: fonts.regular }}>{m.role === 'child' ? 'Barn' : 'Voksen'}</Text>
                  <Pressable onPress={() => setMembers(members.filter((x) => x.id !== m.id))} hitSlop={14} accessibilityRole="button" accessibilityLabel={`Fjern ${m.name}`}>
                    <Feather name="x" size={18} color={c.mutedForeground} />
                  </Pressable>
                </Card>
              ))}
              <Field testID="onb-member-name" label="Familiemedlem" value={memberName} onChangeText={setMemberName} placeholder="Navn" />
              <Segmented options={[{ value: 'adult', label: 'Voksen' }, { value: 'child', label: 'Barn' }]} value={memberRole} onChange={setMemberRole} />
              <Button
                title="Tilføj familiemedlem"
                icon="user-plus"
                variant="secondary"
                disabled={!memberName.trim()}
                onPress={() => {
                  setMembers([...members, { id: newId(), name: memberName.trim(), role: memberRole }]);
                  setMemberName('');
                }}
              />
            </>
          )}

          {step === 'goals' && (
            <>
              <Heading title="Dine mål" sub="Udfyld det, der er relevant nu. Ét mål pr. linje." />
              <Field label="Åndelige mål" value={spiritual} onChangeText={setSpiritual} multiline placeholder="Fx læse en side Koran dagligt" />
              <Field label="Træning og sundhed" value={fitness} onChangeText={setFitness} multiline placeholder="Fx træne tre gange om ugen" />
              <Field label="Økonomi" value={finance} onChangeText={setFinance} multiline placeholder="Fx opbygge en nødopsparing" />
              <Field label="Uddannelse og karriere" value={education} onChangeText={setEducation} multiline placeholder="Fx tage et kursus i ledelse" />
            </>
          )}

          {step === 'habits' && (
            <>
              <Heading title="Vælg dine rutiner" sub="Start med få. Du kan tilføje, redigere og fjerne vaner når som helst." />
              <View style={styles.wrap}>
                {HABIT_TEMPLATES.map((t) => (
                  <Chip key={t.title} label={t.title} selected={habitTitles.includes(t.title)} onPress={() => setHabitTitles(toggle(habitTitles, t.title))} />
                ))}
              </View>
            </>
          )}

          {step === 'preferences' && (
            <>
              <Heading title="Påmindelser og vejledning" sub="Hvor ofte vil du mindes om ting, og hvordan vil du helst vejledes?" />
              <Text style={[styles.label, { color: c.mutedForeground }]}>Påmindelser</Text>
              <Segmented
                options={[{ value: 'minimal', label: 'Få' }, { value: 'balanced', label: 'Afbalanceret' }, { value: 'frequent', label: 'Flere' }]}
                value={reminderFrequency}
                onChange={setReminderFrequency}
              />
              <Text style={[styles.label, { color: c.mutedForeground }]}>Vejledningsstil</Text>
              <Segmented
                options={[{ value: 'gentle', label: 'Blid' }, { value: 'balanced', label: 'Afbalanceret' }, { value: 'direct', label: 'Direkte' }]}
                value={coachingStyle}
                onChange={setCoachingStyle}
              />
              <Body muted size={13}>Vejledningsstilen bruges af den personlige mentor, som kommer i en senere version.</Body>
            </>
          )}

          {step === 'plan' && (
            <>
              <Heading title="Din første livsplan" sub="Bygget ud fra dine egne svar. Du kan redigere den under Mit liv." />
              {plan.length === 0 ? (
                <Card><Body muted>Du har sprunget spørgsmålene over — planen er tom indtil videre, og du kan udfylde den senere.</Body></Card>
              ) : (
                plan.map((s) => (
                  <Card key={s.id} style={{ gap: 6 }}>
                    <Text style={[styles.cardTitle, { color: c.foreground }]}>{s.title}</Text>
                    {s.items.map((it, i) => (
                      <Body key={i} size={14}>· {it}</Body>
                    ))}
                  </Card>
                ))
              )}
              <Card style={{ gap: 4 }}>
                <Text style={[styles.cardTitle, { color: c.foreground }]}>Rutiner</Text>
                <Body muted size={14}>{habitTitles.length} vaner valgt</Body>
              </Card>
            </>
          )}
        </Animated.View>
      </KeyboardAwareScrollViewCompat>

      <View style={[styles.footer, { paddingBottom: (Platform.OS === 'web' ? 34 : insets.bottom) + 12 }]}>
        {step === 'plan' ? (
          <Button testID="onb-finish" title="Kom i gang" icon="check" onPress={finish} />
        ) : (
          <Button testID="onb-next" title={step === 'welcome' ? 'Begynd' : 'Fortsæt'} icon="arrow-right" onPress={next} />
        )}
        {step === 'welcome' ? (
          <>
            <Button testID="onb-restore" title="Gendan fra sikkerhedskopi" variant="ghost" onPress={restoreBackup.start} />
            {restoreBackup.error ? <Body size={13} style={{ textAlign: 'center', color: c.destructive }}>{restoreBackup.error}</Body> : null}
          </>
        ) : null}
      </View>
    </View>
  );
}

function Heading({ title, sub }: { title: string; sub: string }) {
  const c = useColors();
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ fontFamily: fonts.serif, fontSize: 28, color: c.foreground }}>{title}</Text>
      <Body muted>{sub}</Body>
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 24, paddingBottom: 8 },
  dots: { flexDirection: 'row', gap: 5, alignItems: 'center' },
  dot: { height: 6, borderRadius: 3 },
  skip: { fontFamily: fonts.medium, fontSize: 14 },
  icon: { width: 96, height: 96, borderRadius: 22 },
  brand: { fontFamily: fonts.serifBold, fontSize: 36, letterSpacing: 8 },
  tagline: { fontFamily: fonts.medium, fontSize: 15, letterSpacing: 1.5 },
  cardTitle: { fontFamily: fonts.semibold, fontSize: 15 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  label: { fontFamily: fonts.medium, fontSize: 13 },
  memberRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 },
  footer: { paddingHorizontal: 24, paddingTop: 10 },
});
