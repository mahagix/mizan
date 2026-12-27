import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { useStore } from '@/context/AppStore';
import { Body, Button, Card, ComingLater, Field, fonts, ListRow, SectionTitle } from '@/components/ui';

export default function FamilyScreen() {
  const c = useColors();
  const store = useStore();
  const h = store.state.household;
  const [name, setName] = useState(h?.name ?? '');
  const adults = h?.members.filter((m) => m.role === 'adult') ?? [];
  const children = h?.members.filter((m) => m.role === 'child') ?? [];

  return (
    <ScrollView style={{ backgroundColor: c.background }} contentContainerStyle={{ padding: 20, gap: 12, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
      <Card style={{ gap: 10 }}>
        <Field label="Husstandens navn" value={name} onChangeText={setName} onBlur={() => name.trim() && store.renameHousehold(name.trim())} />
      </Card>

      <SectionTitle title="Voksne" />
      <Card style={{ paddingVertical: 4 }}>
        {adults.map((m) => (
          <ListRow
            key={m.id}
            label={m.name + (m.id === store.state.profile?.memberId ? ' (dig)' : '')}
            sub="Voksenprofil"
            onPress={() => router.push({ pathname: '/member/[id]', params: { id: m.id } })}
            right={<Dot color={m.color} />}
          />
        ))}
      </Card>

      <SectionTitle title="Børn" />
      <Card style={{ paddingVertical: children.length ? 4 : 14 }}>
        {children.length === 0 ? (
          <Body muted size={13.5}>Ingen børneprofiler. Børn har ingen konto — profilen styres af en forælder.</Body>
        ) : (
          children.map((m) => (
            <ListRow key={m.id} label={m.name} sub="Styret af forælder" onPress={() => router.push({ pathname: '/member/[id]', params: { id: m.id } })} right={<Dot color={m.color} />} />
          ))
        )}
      </Card>

      <Button testID="add-member" title="Tilføj familiemedlem" icon="user-plus" variant="secondary" onPress={() => router.push({ pathname: '/member/[id]', params: { id: 'new' } })} />

      <Card style={{ gap: 8 }}>
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <Feather name="shield" size={16} color={c.primary} />
          <Text style={[styles.title, { color: c.foreground }]}>Privatliv i familien</Text>
        </View>
        <Body muted size={13.5}>
          Dagbog, sundhed og økonomi er altid private. Kun begivenheder, du markerer som "Familie", vises i familieoversigten. Familiemedlemmer sammenlignes eller rangeres aldrig.
        </Body>
      </Card>

      <SectionTitle title="Kommende familiefunktioner" />
      <Card style={{ paddingVertical: 4 }}>
        <ListRow icon="link" label="Invitér voksne med egen konto" right={<ComingLater />} />
        <ListRow icon="home" label="Husholdningsopgaver" right={<ComingLater />} />
        <ListRow icon="shopping-cart" label="Fælles indkøbsliste" right={<ComingLater />} />
        <ListRow icon="image" label="Familieminder" right={<ComingLater />} />
      </Card>
    </ScrollView>
  );
}

function Dot({ color }: { color: string }) {
  return <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: color }} />;
}

const styles = StyleSheet.create({
  title: { fontFamily: fonts.semibold, fontSize: 15 },
});
