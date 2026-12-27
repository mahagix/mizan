import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { Image } from 'expo-image';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useColors } from '@/hooks/useColors';
import { useStore } from '@/context/AppStore';
import { TabScreen } from '@/components/Screen';
import { Card, Chip, EmptyState, fonts, haptic, IconButton } from '@/components/ui';
import { addMonths, capitalize, formatLongDate, formatMonthYear, todayKey } from '@/lib/date';
import { allTags, filterJournal, JOURNAL_KINDS, kindLabel } from '@/lib/journal';
import { photoUri } from '@/lib/photos';
import type { JournalKind } from '@/lib/types';

export default function JournalScreen() {
  const c = useColors();
  const { state } = useStore();
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState<JournalKind | 'all'>('all');
  const [tag, setTag] = useState<string | null>(null);
  const [month, setMonth] = useState<string | null>(null);

  const entries = useMemo(() => filterJournal(state.journal, { query, kind, tag, month }), [state.journal, query, kind, tag, month]);
  const tags = useMemo(() => allTags(state.journal), [state.journal]);

  const shiftMonth = (dir: 1 | -1) => {
    const base = month ? `${month}-01` : todayKey();
    setMonth(addMonths(base, month ? dir : 0).slice(0, 7));
  };

  return (
    <TabScreen
      title="Dagbog"
      right={<IconButton testID="new-journal" icon="edit-3" filled onPress={() => router.push({ pathname: '/journal/[id]', params: { id: 'new' } })} accessibilityLabel="Nyt indlæg" />}
    >
      <View style={[styles.search, { backgroundColor: c.card, borderColor: c.border }]}>
        <Feather name="search" size={17} color={c.mutedForeground} />
        <TextInput
          testID="journal-search"
          value={query}
          onChangeText={setQuery}
          placeholder="Søg i dagbogen"
          placeholderTextColor={c.mutedForeground + '99'}
          style={[styles.searchInput, { color: c.foreground }]}
        />
        {query ? (
          <Pressable onPress={() => setQuery('')} hitSlop={14} accessibilityRole="button" accessibilityLabel="Ryd søgning">
            <Feather name="x-circle" size={16} color={c.mutedForeground} />
          </Pressable>
        ) : null}
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} style={{ marginHorizontal: -20, flexGrow: 0 }}>
        <View style={{ width: 12 }} />
        <Chip label="Alle" selected={kind === 'all'} onPress={() => setKind('all')} />
        {JOURNAL_KINDS.map((k) => (
          <Chip key={k.value} label={k.label} selected={kind === k.value} onPress={() => setKind(k.value)} />
        ))}
        <View style={{ width: 12 }} />
      </ScrollView>

      <View style={styles.monthRow}>
        <Pressable accessibilityRole="button" accessibilityLabel="Forrige måned" testID="journal-month-prev" onPress={() => shiftMonth(-1)} hitSlop={10}>
          <Feather name="chevron-left" size={20} color={c.primary} />
        </Pressable>
        <Pressable onPress={() => setMonth(month ? null : todayKey().slice(0, 7))}>
          <Text style={[styles.monthText, { color: c.foreground }]}>{month ? formatMonthYear(`${month}-01`) : 'Alle datoer'}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Næste måned" testID="journal-month-next" onPress={() => shiftMonth(1)} hitSlop={10}>
          <Feather name="chevron-right" size={20} color={c.primary} />
        </Pressable>
      </View>

      {tags.length > 0 && (
        <View style={styles.tagRow}>
          {tags.map((t) => (
            <Pressable key={t} hitSlop={9} accessibilityRole="button" accessibilityState={{ selected: tag === t }} onPress={() => { haptic(); setTag(tag === t ? null : t); }} style={[styles.tag, { backgroundColor: tag === t ? c.accent : c.accentSoft }]}>
              <Text style={[styles.tagText, { color: tag === t ? '#FFFFFF' : '#7A6A50' }]}>#{t}</Text>
            </Pressable>
          ))}
        </View>
      )}

      {entries.length === 0 ? (
        <Card>
          <EmptyState
            icon="book-open"
            title={state.journal.length === 0 ? 'Din dagbog er tom' : 'Ingen indlæg matcher'}
            text={state.journal.length === 0 ? 'Skriv dagens første tanke. Dagbogen er altid privat.' : 'Prøv en anden søgning eller et andet filter.'}
            action={state.journal.length === 0 ? 'Skriv indlæg' : undefined}
            onAction={() => router.push({ pathname: '/journal/[id]', params: { id: 'new' } })}
          />
        </Card>
      ) : (
        entries.map((e, i) => (
          <Animated.View key={e.id} entering={FadeInDown.delay(Math.min(i, 8) * 40).duration(300)}>
            <Card testID={`journal-${e.id}`} onPress={() => router.push({ pathname: '/journal/[id]', params: { id: e.id } })} style={{ gap: 6 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={[styles.kind, { color: c.secondary }]}>{kindLabel(e.kind).toUpperCase()}</Text>
                <Text style={[styles.date, { color: c.mutedForeground }]}>{capitalize(formatLongDate(e.date))}</Text>
              </View>
              {e.title ? <Text style={[styles.title, { color: c.foreground }]}>{e.title}</Text> : null}
              <Text style={[styles.body, { color: c.foreground }]} numberOfLines={4}>{e.body}</Text>
              {e.photos.length > 0 ? (
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  {e.photos.slice(0, 3).map((p) => (
                    <Image key={p} source={{ uri: photoUri(p) }} style={styles.thumb} contentFit="cover" />
                  ))}
                </View>
              ) : null}
              {e.tags.length > 0 ? <Text style={[styles.tagText, { color: c.accent }]}>{e.tags.map((t) => `#${t}`).join('  ')}</Text> : null}
            </Card>
          </Animated.View>
        ))
      )}
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, height: 46 },
  searchInput: { flex: 1, fontFamily: fonts.regular, fontSize: 15 },
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 18 },
  monthText: { fontFamily: fonts.semibold, fontSize: 14.5, minWidth: 140, textAlign: 'center' },
  tagRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tag: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  tagText: { fontFamily: fonts.medium, fontSize: 12.5 },
  kind: { fontFamily: fonts.semibold, fontSize: 11, letterSpacing: 1.2 },
  date: { fontFamily: fonts.regular, fontSize: 12.5 },
  title: { fontFamily: fonts.serif, fontSize: 18 },
  body: { fontFamily: fonts.regular, fontSize: 14.5, lineHeight: 21 },
  thumb: { width: 64, height: 64, borderRadius: 10 },
});
