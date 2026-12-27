import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { Body, Card, ComingLater, fonts } from '@/components/ui';
import { MODULES } from '@/lib/modules';

export default function ModuleScreen() {
  const c = useColors();
  const { key } = useLocalSearchParams<{ key: string }>();
  const m = MODULES.find((x) => x.key === key);
  if (!m) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: c.background }}>
        <Body muted>Modulet findes ikke.</Body>
      </View>
    );
  }
  return (
    <ScrollView style={{ backgroundColor: c.background }} contentContainerStyle={{ padding: 20, gap: 14, paddingBottom: 60 }}>
      <Stack.Screen options={{ title: m.title }} />
      <Card style={{ gap: 12, alignItems: 'flex-start' }}>
        <View style={[styles.icon, { backgroundColor: c.primarySoft }]}>
          <Feather name={m.icon as keyof typeof Feather.glyphMap} size={24} color={c.primary} />
        </View>
        <Text style={[styles.title, { color: c.foreground }]}>{m.title}</Text>
        <Body muted>{m.summary}</Body>
        <ComingLater />
      </Card>
      <Card style={{ gap: 10 }}>
        <Text style={[styles.sub, { color: c.foreground }]}>Planlagt i fase {m.phase}</Text>
        {m.features.map((f) => (
          <View key={f} style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
            <View style={[styles.bullet, { backgroundColor: c.accent }]} />
            <Body size={14.5}>{f}</Body>
          </View>
        ))}
      </Card>
      <Body muted size={12.5} style={{ textAlign: 'center' }}>Ingen data vises her, før modulet er bygget.</Body>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  icon: { width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: fonts.serif, fontSize: 24 },
  sub: { fontFamily: fonts.semibold, fontSize: 15 },
  bullet: { width: 6, height: 6, borderRadius: 3 },
});
