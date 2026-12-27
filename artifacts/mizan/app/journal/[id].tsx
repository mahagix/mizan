import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useColors } from '@/hooks/useColors';
import { useStore } from '@/context/AppStore';
import { showToast } from '@/lib/toast';
import { DateField } from '@/components/pickers';
import { useUnsavedGuard } from '@/hooks/useUnsavedGuard';
import { FormScreen } from '@/components/Screen';
import { confirmAction } from '@/components/confirm';
import { Body, Button, Chip, Field, fonts, haptic } from '@/components/ui';
import { formatDanishDate, newId, parseDanishDate, todayKey } from '@/lib/date';
import { JOURNAL_KINDS, parseTags } from '@/lib/journal';
import { keepPhoto, photoUri } from '@/lib/photos';
import type { JournalEntry, JournalKind } from '@/lib/types';

export default function JournalEditor() {
  const c = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const store = useStore();
  const existing = store.state.journal.find((e) => e.id === id);

  const [kind, setKind] = useState<JournalKind>(existing?.kind ?? 'entry');
  const [date, setDate] = useState(formatDanishDate(existing?.date ?? todayKey()));
  const [title, setTitle] = useState(existing?.title ?? '');
  const [body, setBody] = useState(existing?.body ?? '');
  const [tags, setTags] = useState(existing?.tags.join(', ') ?? '');
  const [photos, setPhotos] = useState<string[]>(existing?.photos ?? []);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [photoError, setPhotoError] = useState<string | null>(null);

  const leave = useUnsavedGuard([kind, date, title, body, tags, photos]);

  const pickPhoto = async () => {
    setPhotoError(null);
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        setPhotoError('Adgang til billeder blev ikke givet. Du kan ændre det i iPhone-indstillinger.');
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
      if (!res.canceled && res.assets[0]) {
        const ref = await keepPhoto(res.assets[0].uri);
        setPhotos((list) => [...list, ref]);
      }
    } catch {
      setPhotoError('Billedet kunne ikke hentes eller gemmes.');
    }
  };

  const save = () => {
    const e: Record<string, string> = {};
    const dk = parseDanishDate(date);
    if (!dk) e.date = 'Brug formatet DD.MM.ÅÅÅÅ.';
    if (!body.trim() && !title.trim()) e.body = 'Skriv noget, før du gemmer.';
    setErrors(e);
    if (Object.keys(e).length || !dk) {
      haptic('warning');
      return;
    }
    const ts = new Date().toISOString();
    const entry: JournalEntry = {
      id: existing?.id ?? newId(),
      date: dk,
      kind,
      title: title.trim(),
      body: body.trim(),
      tags: parseTags(tags),
      photos,
      createdAt: existing?.createdAt ?? ts,
      updatedAt: ts,
    };
    haptic('success');
    store.saveJournal(entry);
    showToast('Indlægget er gemt');
    leave();
  };

  return (
    <FormScreen>
      <View style={styles.wrap}>
        {JOURNAL_KINDS.map((k) => (
          <Chip key={k.value} label={k.label} selected={kind === k.value} onPress={() => setKind(k.value)} />
        ))}
      </View>
      <DateField label="Dato" value={date} onChange={setDate} quick={['today', 'yesterday']} error={errors.date} />
      <Field testID="journal-title" label="Overskrift (valgfri)" value={title} onChangeText={setTitle} />
      <Field testID="journal-body" label="Tekst" value={body} onChangeText={setBody} multiline style={{ minHeight: 180, fontFamily: 'Lora_500Medium', fontSize: 16 }} error={errors.body} autoFocus={!existing} />
      <Field label="Tags" value={tags} onChangeText={setTags} placeholder="familie, arbejde" hint="Adskil med komma" autoCapitalize="none" />

      <View style={{ gap: 8 }}>
        <Text style={[styles.label, { color: c.mutedForeground }]}>Billeder</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {photos.map((p) => (
            <View key={p}>
              <Image source={{ uri: photoUri(p) }} style={styles.photo} contentFit="cover" />
              <Pressable onPress={() => setPhotos(photos.filter((x) => x !== p))} style={[styles.remove, { backgroundColor: c.card }]} hitSlop={12} accessibilityRole="button" accessibilityLabel="Fjern billede">
                <Feather name="x" size={14} color={c.foreground} />
              </Pressable>
            </View>
          ))}
          <Pressable accessibilityRole="button" accessibilityLabel="Tilføj billede" testID="journal-add-photo" onPress={pickPhoto} style={[styles.photo, styles.addPhoto, { borderColor: c.border }]}>
            <Feather name="image" size={20} color={c.mutedForeground} />
          </Pressable>
        </View>
        {photoError ? <Body muted size={13}>{photoError}</Body> : null}
      </View>

      <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
        <Feather name="lock" size={12} color={c.mutedForeground} />
        <Body muted size={12.5}>Dagbogen er privat og deles aldrig med familien.</Body>
      </View>

      <Button testID="journal-save" title="Gem" icon="check" onPress={save} />
      {existing ? (
        <Button
          title="Slet indlæg"
          icon="trash-2"
          variant="ghost"
          onPress={() =>
            confirmAction('Slet indlæg', 'Indlægget slettes permanent.', () => {
              store.deleteJournal(existing.id);
              showToast('Indlægget er slettet');
              leave();
            })
          }
        />
      ) : null}
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  label: { fontFamily: fonts.medium, fontSize: 13 },
  photo: { width: 84, height: 84, borderRadius: 12 },
  addPhoto: { borderWidth: 1.5, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center' },
  remove: { position: 'absolute', top: 4, right: 4, width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
});
