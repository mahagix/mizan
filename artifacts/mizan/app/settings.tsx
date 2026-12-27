import React, { useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { changeLockSetting, LOCK_MESSAGES } from '@/lib/appLock';
import { authenticate, biometricsReady } from '@/lib/deviceAuth';
import { useColors } from '@/hooks/useColors';
import { useStore } from '@/context/AppStore';
import { showToast } from '@/lib/toast';
import { confirmAction } from '@/components/confirm';
import { Body, Button, Card, Chip, Field, fonts, ListRow, SectionTitle, ToggleRow } from '@/components/ui';
import { METHODS } from '@/lib/prayer';
import { exportBackup } from '@/lib/backupFiles';
import { useRestoreBackup } from '@/components/useRestoreBackup';
import type { DashboardSection, PrayerSettings } from '@/lib/types';

const SECTION_LABELS: Record<DashboardSection, string> = {
  quote: 'Dagens vers eller hadith',
  priorities: 'Tre prioriteter',
  agenda: 'Kalender i dag',
  routine: 'Rutiner og vaner',
  prayer: 'Bønnetider',
  reminders: 'Påmindelser',
  journal: 'Dagbog',
  tasks: 'Opgaver',
  family: 'Familie',
};

export default function SettingsScreen() {
  const c = useColors();
  const store = useStore();
  const s = store.state.settings;
  const [city, setCity] = useState(s.prayer.city);
  const [lat, setLat] = useState(String(s.prayer.latitude));
  const [lng, setLng] = useState(String(s.prayer.longitude));
  const [prayerError, setPrayerError] = useState<string | null>(null);
  const [bioError, setBioError] = useState<string | null>(null);

  const setPrayer = (patch: Partial<PrayerSettings>) => store.updateSettings((x) => ({ ...x, prayer: { ...x.prayer, ...patch } }));

  const savePlace = () => {
    const la = Number(lat.replace(',', '.'));
    const lo = Number(lng.replace(',', '.'));
    if (!city.trim() || !Number.isFinite(la) || !Number.isFinite(lo) || Math.abs(la) > 66 || Math.abs(lo) > 180) {
      setPrayerError('Angiv by samt gyldig breddegrad (maks. ±66) og længdegrad.');
      return;
    }
    setPrayerError(null);
    setPrayer({ city: city.trim(), latitude: la, longitude: lo });
    showToast('Placeringen er gemt');
  };

  const toggleBio = async (v: boolean) => {
    setBioError(null);
    if (Platform.OS === 'web') return setBioError('Face ID er kun tilgængelig i appen på telefonen.');
    setBioError(
      await changeLockSetting(v, {
        biometricsReady,
        authenticate,
        apply: (biometricLock) => store.updateSettings((x) => ({ ...x, biometricLock })),
      }),
    );
  };

  const restoreBackup = useRestoreBackup();
  const [dataNote, setDataNote] = useState<string | null>(null);

  const exportData = async () => {
    setDataNote(null);
    try {
      const { missingPhotos } = await exportBackup(store.state);
      if (missingPhotos) setDataNote(`${missingPhotos} billede(r) findes ikke længere og er ikke med i kopien.`);
    } catch {
      setDataNote('Sikkerhedskopien kunne ikke oprettes.');
    }
  };

  const undoRestore = () =>
    confirmAction('Fortryd gendannelse', 'Dataene fra før den seneste gendannelse hentes tilbage.', () => {
      store
        .undoRestore()
        .then((ok) => (ok ? router.replace('/') : setDataNote('Der er ingen gendannelse at fortryde.')))
        .catch(() => setDataNote('De tidligere data kunne ikke hentes.'));
    }, 'Fortryd');

  const deleteAll = () =>
    confirmAction('Slet alle data', 'Alt — profil, kalender, vaner, dagbog og familie — slettes permanent fra denne enhed. Det kan ikke fortrydes.', async () => {
      // Deleting everything also removes the lock, so it must be authorised.
      if (s.biometricLock && Platform.OS !== 'web') {
        const result = await authenticate('Slet alle data');
        if (result !== 'success') return setDataNote(LOCK_MESSAGES[result]);
      }
      await store.resetAll();
      router.replace('/onboarding');
    }, 'Slet alt');

  return (
    <ScrollView style={{ backgroundColor: c.background }} contentContainerStyle={{ padding: 20, gap: 12, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
      <SectionTitle title="Konto og data" />
      <Card style={{ gap: 8, backgroundColor: c.accentSoft }}>
        <Text style={[styles.title, { color: '#5F523D' }]}>Lokal tilstand</Text>
        <Body size={13.5} style={{ color: '#5F523D' }}>
          Dine data gemmes kun på denne telefon og sendes ingen steder hen. Konto med login og synkronisering mellem enheder kommer, når serveren er sat op. Slettes appen, slettes dataene — gem en sikkerhedskopi for at tage en kopi med.
        </Body>
      </Card>

      <SectionTitle title="Forside" />
      <Card style={{ paddingVertical: 4 }}>
        {(Object.keys(SECTION_LABELS) as DashboardSection[]).map((k) => (
          <ToggleRow key={k} label={SECTION_LABELS[k]} value={s.dashboardSections[k]} onChange={(v) => store.updateSettings((x) => ({ ...x, dashboardSections: { ...x.dashboardSections, [k]: v } }))} />
        ))}
      </Card>

      <SectionTitle title="Bønnetider" />
      <Card style={{ gap: 12 }}>
        <Field label="By" value={city} onChangeText={setCity} />
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <View style={{ flex: 1 }}><Field label="Breddegrad" value={lat} onChangeText={setLat} keyboardType="numbers-and-punctuation" /></View>
          <View style={{ flex: 1 }}><Field label="Længdegrad" value={lng} onChangeText={setLng} keyboardType="numbers-and-punctuation" /></View>
        </View>
        {prayerError ? <Text style={{ color: c.destructive, fontFamily: fonts.regular, fontSize: 13 }}>{prayerError}</Text> : null}
        <Button title="Gem placering" variant="secondary" onPress={savePlace} />
        <Text style={[styles.label, { color: c.mutedForeground }]}>Beregningsmetode</Text>
        <View style={styles.wrap}>
          {(Object.keys(METHODS) as PrayerSettings['method'][]).map((m) => (
            <Chip key={m} label={METHODS[m].name} selected={s.prayer.method === m} onPress={() => setPrayer({ method: m })} />
          ))}
        </View>
        <Text style={[styles.label, { color: c.mutedForeground }]}>Asr</Text>
        <View style={styles.wrap}>
          <Chip label="Standard (Shafi'i, Maliki, Hanbali)" selected={s.prayer.asr === 'standard'} onPress={() => setPrayer({ asr: 'standard' })} />
          <Chip label="Hanafi" selected={s.prayer.asr === 'hanafi'} onPress={() => setPrayer({ asr: 'hanafi' })} />
        </View>
        <Body muted size={12.5}>Tiderne er beregnede. Ved høje breddegrader, særligt om sommeren, kan de afvige fra din lokale moskés kalender — følg den, hvis der er forskel.</Body>
      </Card>

      <SectionTitle title="Privatliv" />
      <Card style={{ paddingVertical: 4 }}>
        <ToggleRow testID="bio-lock" label="Lås med Face ID" sub="Kræves ved åbning og efter 1 minut i baggrunden" value={s.biometricLock} onChange={toggleBio} />
        {bioError ? <Text style={{ color: c.destructive, fontFamily: fonts.regular, fontSize: 13, paddingBottom: 8 }}>{bioError}</Text> : null}
      </Card>

      <Card style={{ paddingVertical: 4 }}>
        <ListRow testID="export-data" icon="download" label="Gem sikkerhedskopi" sub="En fil med alle data og billeder. Den er ikke krypteret." onPress={exportData} />
        <ListRow testID="import-data" icon="upload" label="Gendan fra sikkerhedskopi" sub="Vælg en MIZAN-fil" onPress={restoreBackup.start} />
        <ListRow testID="undo-restore" icon="rotate-ccw" label="Fortryd seneste gendannelse" onPress={undoRestore} />
        {dataNote || restoreBackup.error ? <Text style={{ color: c.destructive, fontFamily: fonts.regular, fontSize: 13, paddingBottom: 8 }}>{dataNote ?? restoreBackup.error}</Text> : null}
        <ListRow testID="delete-all" icon="trash-2" label="Slet alle data" danger onPress={deleteAll} />
      </Card>

      <Body muted size={12} style={{ textAlign: 'center', marginTop: 8 }}>MIZAN · Tro · Disciplin · Balance · Fase 1</Body>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: fonts.semibold, fontSize: 15 },
  label: { fontFamily: fonts.medium, fontSize: 13 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
