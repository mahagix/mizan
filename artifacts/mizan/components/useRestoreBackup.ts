import { useState } from 'react';
import { router } from 'expo-router';
import { useStore } from '@/context/AppStore';
import { confirmAction } from '@/components/confirm';
import { pickBackup } from '@/lib/backupFiles';
import { formatShortDate, toKey } from '@/lib/date';
import { StateError } from '@/lib/migrate';

/** Pick a backup file, show what is in it, and restore only after confirmation. */
export function useRestoreBackup(onRestored: () => void = () => router.replace('/')) {
  const { restore } = useStore();
  const [error, setError] = useState<string | null>(null);

  const start = async () => {
    setError(null);
    try {
      const backup = await pickBackup();
      if (!backup) return;
      const s = backup.state;
      const when = backup.exportedAt ? ` fra ${formatShortDate(toKey(new Date(backup.exportedAt)))}` : '';
      confirmAction(
        'Gendan sikkerhedskopi',
        `Kopien${when} tilhører ${s.profile?.name} og har ${s.journal.length} dagbogsindlæg, ${s.events.length} begivenheder og ${s.habits.length} vaner. Den erstatter dataene i appen.`,
        () => {
          restore(backup)
            .then(onRestored)
            .catch(() => setError('Gendannelsen mislykkedes. Dine nuværende data er ikke ændret.'));
        },
        'Gendan',
      );
    } catch (e) {
      setError(
        e instanceof StateError && e.reason === 'newer'
          ? 'Kopien kommer fra en nyere version af MIZAN. Opdatér appen først.'
          : 'Filen er ikke en gyldig MIZAN-sikkerhedskopi.',
      );
    }
  };

  return { start, error };
}
