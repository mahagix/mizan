import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { useStore } from '@/context/AppStore';
import { showToast } from '@/lib/toast';
import { DateField } from '@/components/pickers';
import { useUnsavedGuard } from '@/hooks/useUnsavedGuard';
import { FormScreen } from '@/components/Screen';
import { confirmAction } from '@/components/confirm';
import { Body, Button, Field, fonts, haptic, Segmented } from '@/components/ui';
import { formatDanishDate, newId, parseDanishDate } from '@/lib/date';
import { MEMBER_COLORS } from '@/lib/defaults';
import type { HouseholdMember, MemberRole } from '@/lib/types';

export default function MemberEditor() {
  const c = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const store = useStore();
  const members = store.state.household?.members ?? [];
  const existing = members.find((m) => m.id === id);
  const selfId = store.state.profile?.memberId;
  const isSelf = existing?.id === selfId;

  const [name, setName] = useState(existing?.name ?? '');
  const [role, setRole] = useState<MemberRole>(existing?.role ?? 'adult');
  const [birth, setBirth] = useState(existing?.birthDate ? formatDanishDate(existing.birthDate) : '');
  const [color, setColor] = useState(existing?.color ?? MEMBER_COLORS[members.length % MEMBER_COLORS.length]);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const leave = useUnsavedGuard([name, role, birth, color]);

  const save = () => {
    const e: Record<string, string> = {};
    if (!name.trim()) e.name = 'Skriv et navn.';
    let bd: string | undefined;
    if (birth.trim()) {
      const p = parseDanishDate(birth);
      if (!p) e.birth = 'Brug formatet DD.MM.ÅÅÅÅ.';
      else bd = p;
    }
    setErrors(e);
    if (Object.keys(e).length) {
      haptic('warning');
      return;
    }
    const m: HouseholdMember = {
      id: existing?.id ?? newId(),
      name: name.trim(),
      role: isSelf ? 'adult' : role,
      managedBy: (isSelf ? 'adult' : role) === 'child' ? existing?.managedBy ?? selfId : undefined,
      birthDate: bd,
      color,
    };
    haptic('success');
    store.saveMember(m);
    showToast('Familiemedlemmet er gemt');
    if (isSelf) store.updateProfile({ name: m.name });
    leave();
  };

  return (
    <FormScreen>
      <Field testID="member-name" label="Navn" value={name} onChangeText={setName} error={errors.name} autoFocus={!existing} />
      {!isSelf && <Segmented options={[{ value: 'adult', label: 'Voksen' }, { value: 'child', label: 'Barn' }]} value={role} onChange={setRole} />}
      {role === 'child' && !isSelf ? <Body muted size={13}>Barnet får ingen konto. Profilen styres af dig, og oplysningerne beskyttes ekstra.</Body> : null}
      <DateField label="Fødselsdato (valgfri)" value={birth} onChange={setBirth} optional maximumDate={new Date()} fallback="01.01.2000" error={errors.birth} />
      <View style={{ gap: 8 }}>
        <Text style={[styles.label, { color: c.mutedForeground }]}>Farve</Text>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          {MEMBER_COLORS.map((col) => (
            <Pressable key={col} hitSlop={5} accessibilityRole="button" accessibilityLabel={`Farve ${MEMBER_COLORS.indexOf(col) + 1}`} accessibilityState={{ selected: color === col }} onPress={() => { haptic(); setColor(col); }} style={[styles.swatch, { backgroundColor: col, borderColor: color === col ? c.foreground : 'transparent' }]}>
              {color === col ? <Feather name="check" size={14} color="#FFFFFF" /> : null}
            </Pressable>
          ))}
        </View>
      </View>
      <Button testID="member-save" title="Gem" icon="check" onPress={save} />
      {existing && !isSelf ? (
        <Button
          title="Fjern fra husstanden"
          icon="user-x"
          variant="ghost"
          onPress={() =>
            confirmAction('Fjern familiemedlem', `${existing.name} fjernes fra husstanden og fra familiebegivenheder.`, () => {
              store.removeMember(existing.id);
              leave();
            }, 'Fjern')
          }
        />
      ) : null}
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  label: { fontFamily: fonts.medium, fontSize: 13 },
  swatch: { width: 34, height: 34, borderRadius: 17, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
});
