import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useColors } from '@/hooks/useColors';
import { useStore } from '@/context/AppStore';
import { TabScreen } from '@/components/Screen';
import { Body, Card, ComingLater, fonts, ListRow, SectionTitle } from '@/components/ui';

const CAPABILITIES: { icon: keyof typeof Feather.glyphMap; text: string }[] = [
  { icon: 'sunrise', text: 'Morgenbriefing ud fra din kalender og dine prioriteter' },
  { icon: 'list', text: 'Hjælp til at prioritere og lægge en realistisk dagsplan' },
  { icon: 'refresh-ccw', text: 'Blid hjælp tilbage på sporet efter missede rutiner' },
  { icon: 'calendar', text: 'Ugentlige refleksioner og gennemgang af langsigtede mål' },
  { icon: 'thermometer', text: 'Tilpasning ved sygdom, stress, ferie og travle perioder' },
];

const PRINCIPLES = [
  'Taler dansk og behandler dig med respekt — aldrig skam eller skyld.',
  'Er ikke læge, økonomisk rådgiver eller islamisk lærd.',
  'Ser kun de data, du udtrykkeligt giver adgang til.',
  'Ændrer aldrig din kalender, dine mål eller rutiner uden din godkendelse.',
  'Du kan se og slette alt, mentoren husker.',
];

const STYLE_LABEL = { gentle: 'Blid', balanced: 'Afbalanceret', direct: 'Direkte' } as const;

export default function Mentor() {
  const c = useColors();
  const { state } = useStore();
  return (
    <TabScreen title="Mentor">
      <Card style={{ gap: 12, backgroundColor: c.primary }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View style={[styles.icon, { backgroundColor: 'rgba(255,255,255,0.14)' }]}>
            <Feather name="compass" size={22} color="#FFFFFF" />
          </View>
          <View style={[styles.pill]}>
            <Text style={styles.pillText}>Kommer senere</Text>
          </View>
        </View>
        <Text style={styles.heroTitle}>Din personlige mentor</Text>
        <Text style={styles.heroBody}>
          En afbalanceret og praktisk sparringspartner, der kender dine mål og værdier. Mentoren bygges sikkert via en server — ingen AI er aktiv i denne version.
        </Text>
      </Card>

      <SectionTitle title="Det kommer mentoren til at kunne" />
      <Card style={{ gap: 14 }}>
        {CAPABILITIES.map((cap) => (
          <View key={cap.text} style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
            <Feather name={cap.icon} size={17} color={c.secondary} />
            <Body size={14.5} style={{ flex: 1 }}>{cap.text}</Body>
          </View>
        ))}
      </Card>

      <SectionTitle title="Principper" />
      <Card style={{ gap: 10 }}>
        {PRINCIPLES.map((p) => (
          <View key={p} style={{ flexDirection: 'row', gap: 10 }}>
            <Feather name="check" size={15} color={c.primary} style={{ marginTop: 3 }} />
            <Body size={14} style={{ flex: 1 }}>{p}</Body>
          </View>
        ))}
      </Card>

      <SectionTitle title="Dine præferencer" />
      <Card style={{ paddingVertical: 4 }}>
        <ListRow
          icon="message-circle"
          label="Vejledningsstil"
          sub={state.profile ? STYLE_LABEL[state.profile.coachingStyle] : undefined}
          onPress={() => router.push('/profile')}
        />
        <ListRow icon="shield" label="AI-adgang til dine data" sub="Ingen adgang — slås først til med dit udtrykkelige samtykke" right={<ComingLater />} />
        <ListRow icon="database" label="Mentorens hukommelse" sub="Intet gemt" right={<ComingLater />} />
      </Card>
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  icon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  pill: { backgroundColor: 'rgba(255,255,255,0.16)', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  pillText: { color: '#FFFFFF', fontFamily: fonts.semibold, fontSize: 11.5 },
  heroTitle: { color: '#FFFFFF', fontFamily: fonts.serif, fontSize: 24 },
  heroBody: { color: '#DDE5DA', fontFamily: fonts.regular, fontSize: 14.5, lineHeight: 21 },
});
