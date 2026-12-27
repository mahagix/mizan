import React, { useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text } from 'react-native';
import { useColors } from '@/hooks/useColors';
import { useStore } from '@/context/AppStore';
import { Body, Button, fonts } from '@/components/ui';
import { useRestoreBackup } from '@/components/useRestoreBackup';
import { shareText } from '@/lib/backupFiles';
import { LOCK_MESSAGES } from '@/lib/appLock';
import { authenticate } from '@/lib/deviceAuth';

const MESSAGES = {
  read: 'Dine data kunne ikke læses lige nu.',
  corrupt: 'Dine gemte data er beskadiget og kunne ikke åbnes.',
  newer: 'Dine data er gemt af en nyere version af MIZAN. Opdatér appen for at åbne dem.',
};

/** Shown when stored data cannot be opened. Nothing is overwritten from here without a choice. */
export function Recovery({ onAuthenticated }: { onAuthenticated: () => void }) {
  const c = useColors();
  const { loadProblem, retryLoad, restoreLastGood } = useStore();
  const { start, error } = useRestoreBackup(() => {}); // the app remounts by itself
  const [note, setNote] = useState<string | null>(null);
  if (!loadProblem) return null;
  const { reason, raw } = loadProblem;

  // The lock setting may be unreadable here, so ask the phone's owner before
  // showing or replacing data. A phone with no passcode cannot be asked.
  const asOwner = async (action: () => void) => {
    setNote(null);
    const result = Platform.OS === 'web' ? 'success' : await authenticate('Få adgang til dine data');
    if (result === 'success') onAuthenticated();
    if (result === 'success' || result === 'unavailable') action();
    else setNote(LOCK_MESSAGES[result]);
  };

  return (
    <ScrollView style={{ backgroundColor: c.background }} contentContainerStyle={styles.content}>
      <Text style={[styles.brand, { color: c.foreground }]}>MIZAN</Text>
      <Body muted style={{ textAlign: 'center' }}>{MESSAGES[reason]} Intet er slettet.</Body>
      <Button testID="retry-load" title="Prøv igen" icon="refresh-cw" onPress={retryLoad} />
      {raw !== null ? (
        <Button
          title="Gem en kopi af mine data"
          icon="download"
          variant="secondary"
          onPress={() => asOwner(() => void shareText(raw, 'mizan-raadata.json').catch(() => setNote('Kopien kunne ikke gemmes.')))}
        />
      ) : null}
      {reason === 'corrupt' ? (
        <>
          <Button
            title="Brug data fra sidste start"
            icon="rotate-ccw"
            variant="secondary"
            onPress={() =>
              asOwner(() => {
                restoreLastGood()
                  .then((ok) => !ok && setNote('Der findes ingen tidligere kopi.'))
                  .catch(() => setNote('Den tidligere kopi kunne ikke åbnes.'));
              })
            }
          />
          <Button title="Gendan fra sikkerhedskopi" icon="upload" variant="ghost" onPress={() => asOwner(() => void start())} />
        </>
      ) : null}
      {note || error ? <Body size={13.5} style={{ textAlign: 'center', color: c.destructive }}>{note ?? error}</Body> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, justifyContent: 'center', gap: 14, padding: 32 },
  brand: { fontFamily: fonts.serifBold, fontSize: 30, letterSpacing: 6, textAlign: 'center' },
});
