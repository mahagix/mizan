/** Writing, sharing and picking backup files. */
import { Platform } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Backup, parseBackup, serialiseBackup } from './backup';
import { todayKey } from './date';
import { findPhoto, newPhotoRef } from './photos';
import type { AppState } from './types';

/** Save text as a file and open the share sheet (download in the browser). */
export async function shareText(text: string, name: string): Promise<void> {
  if (Platform.OS === 'web') {
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
    return;
  }
  if (!(await Sharing.isAvailableAsync())) throw new Error('sharing unavailable');
  const file = new File(Paths.cache, name);
  if (file.exists) file.delete();
  file.create();
  await file.write(text);
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json', UTI: 'public.json' });
  // On iOS the sheet has closed here, so the private temporary copy can go.
  if (Platform.OS === 'ios' && file.exists) file.delete();
}

/** Returns how many photos could not be included. */
export async function exportBackup(state: AppState): Promise<{ missingPhotos: number }> {
  const photos: Record<string, string> = {};
  let missingPhotos = 0;
  const journal = [];
  for (const entry of state.journal) {
    const refs: string[] = [];
    for (const ref of entry.photos) {
      const file = findPhoto(ref);
      if (!file) {
        missingPhotos++;
        refs.push(ref);
        continue;
      }
      const name = ref.startsWith('journal-photos/') ? ref : newPhotoRef(file.uri);
      photos[name] = await file.base64();
      refs.push(name);
    }
    journal.push({ ...entry, photos: refs });
  }
  await shareText(serialiseBackup({ ...state, journal }, photos), `mizan-backup-${todayKey()}.json`);
  return { missingPhotos };
}

/** Returns null if the user cancels. Throws StateError for files that are not a backup. */
export async function pickBackup(): Promise<Backup | null> {
  const res = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain'], copyToCacheDirectory: true });
  if (res.canceled || !res.assets[0]) return null;
  const asset = res.assets[0];
  const text = Platform.OS === 'web' && asset.file ? await asset.file.text() : await new File(asset.uri).text();
  return parseBackup(text);
}
