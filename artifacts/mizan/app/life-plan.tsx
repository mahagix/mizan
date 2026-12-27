import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { useStore } from '@/context/AppStore';
import { FormScreen } from '@/components/Screen';
import { confirmAction } from '@/components/confirm';
import { Body, Button, Card, EmptyState, Field, fonts, haptic } from '@/components/ui';
import { generateLifePlan } from '@/lib/defaults';
import { newId } from '@/lib/date';
import type { LifePlanSection } from '@/lib/types';

export default function LifePlanScreen() {
  const c = useColors();
  const store = useStore();
  const plan = store.state.lifePlan;
  const [newSection, setNewSection] = useState('');

  const setSection = (s: LifePlanSection) => store.setLifePlan(plan.map((x) => (x.id === s.id ? s : x)));

  return (
    <FormScreen>
      <Body muted size={13.5}>Din livsplan er bygget ud fra dine egne svar. Ret, tilføj og fjern frit — den er din.</Body>
      {plan.length === 0 && (
        <Card>
          <EmptyState icon="map" title="Planen er tom" text="Tilføj et område herunder, eller generér planen igen ud fra din profil." />
        </Card>
      )}
      {plan.map((s) => (
        <SectionCard
          key={s.id}
          section={s}
          onChange={setSection}
          onDelete={() => confirmAction('Fjern område', `"${s.title}" fjernes fra planen.`, () => store.setLifePlan(plan.filter((x) => x.id !== s.id)), 'Fjern')}
        />
      ))}
      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-end' }}>
        <View style={{ flex: 1 }}>
          <Field testID="plan-new-section" label="Nyt område" value={newSection} onChangeText={setNewSection} placeholder="Fx Ægteskab" />
        </View>
        <Button
          title="Tilføj"
          variant="secondary"
          disabled={!newSection.trim()}
          onPress={() => {
            store.setLifePlan([...plan, { id: newId(), title: newSection.trim(), items: [] }]);
            setNewSection('');
          }}
        />
      </View>
      {store.state.profile ? (
        <Button
          title="Generér igen ud fra profil"
          icon="refresh-cw"
          variant="ghost"
          onPress={() =>
            confirmAction('Generér plan igen', 'Den nuværende plan erstattes af en ny, bygget ud fra din profil.', () => store.setLifePlan(generateLifePlan(store.state.profile!)), 'Erstat')
          }
        />
      ) : null}
    </FormScreen>
  );
}

function SectionCard({ section, onChange, onDelete }: { section: LifePlanSection; onChange: (s: LifePlanSection) => void; onDelete: () => void }) {
  const c = useColors();
  const [item, setItem] = useState('');
  const add = () => {
    if (!item.trim()) return;
    haptic('success');
    onChange({ ...section, items: [...section.items, item.trim()] });
    setItem('');
  };
  return (
    <Card style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <TextInput
          value={section.title}
          onChangeText={(t) => onChange({ ...section, title: t })}
          style={[styles.title, { color: c.foreground, flex: 1 }]}
        />
        <Pressable onPress={onDelete} hitSlop={14} accessibilityRole="button" accessibilityLabel={`Fjern området ${section.title}`}>
          <Feather name="trash-2" size={16} color={c.mutedForeground} />
        </Pressable>
      </View>
      {section.items.map((it, i) => (
        <View key={`${i}-${it}`} style={styles.itemRow}>
          <View style={[styles.bullet, { backgroundColor: c.accent }]} />
          <TextInput
            defaultValue={it}
            onEndEditing={(e) => {
              const v = e.nativeEvent.text.trim();
              const items = [...section.items];
              if (v) items[i] = v;
              else items.splice(i, 1);
              onChange({ ...section, items });
            }}
            multiline
            style={[styles.item, { color: c.foreground }]}
          />
          <Pressable onPress={() => { haptic('warning'); onChange({ ...section, items: section.items.filter((_, j) => j !== i) }); }} hitSlop={14} accessibilityRole="button" accessibilityLabel={`Fjern punktet ${it}`}>
            <Feather name="x" size={15} color={c.mutedForeground} />
          </Pressable>
        </View>
      ))}
      <View style={styles.itemRow}>
        <Feather name="plus" size={15} color={c.accent} />
        <TextInput value={item} onChangeText={setItem} onSubmitEditing={add} placeholder="Tilføj punkt" placeholderTextColor={c.mutedForeground + '99'} returnKeyType="done" style={[styles.item, { color: c.foreground }]} />
        {item.trim() ? (
          <Pressable onPress={add} hitSlop={14} accessibilityRole="button">
            <Text style={{ color: c.primary, fontFamily: fonts.semibold }}>Tilføj</Text>
          </Pressable>
        ) : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: fonts.serif, fontSize: 18, paddingVertical: 2 },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  bullet: { width: 6, height: 6, borderRadius: 3 },
  item: { flex: 1, fontFamily: fonts.regular, fontSize: 14.5, paddingVertical: 4 },
});
