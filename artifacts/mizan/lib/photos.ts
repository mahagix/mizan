/** Journal photos kept in the app's permanent document folder. */
import { Platform } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';
import { isManagedPhoto, PHOTO_DIR } from './backup';
import { newId } from './date';

const supported = Platform.OS !== 'web';

function folder(): Directory {
  const dir = new Directory(Paths.document, PHOTO_DIR);
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return dir;
}

/**
 * Only the relative reference is stored, because iOS can change the absolute
 * path of the app folder when the app is updated.
 */
export function photoUri(ref: string): string {
  return supported && isManagedPhoto(ref) ? new File(Paths.document, ref).uri : ref;
}

/** Find a photo's file, including old cache references whose folder path has moved. */
export function findPhoto(ref: string): File | null {
  if (!supported) return null;
  try {
    if (isManagedPhoto(ref)) {
      const file = new File(Paths.document, ref);
      return file.exists ? file : null;
    }
    const direct = new File(ref);
    if (direct.exists) return direct;
    const moved = new File(Paths.cache, 'ImagePicker', ref.split('/').pop() ?? '');
    return moved.exists ? moved : null;
  } catch {
    return null;
  }
}

export const newPhotoRef = (source: string) => {
  const ext = source.match(/\.([A-Za-z0-9]+)$/)?.[1] ?? 'jpg';
  return `${PHOTO_DIR}/${newId()}.${ext.toLowerCase()}`;
};

/** Copy into permanent storage. The original is left untouched. Throws if the copy fails. */
export async function keepPhoto(source: File | string): Promise<string> {
  if (!supported) return typeof source === 'string' ? source : source.uri;
  const from = typeof source === 'string' ? new File(source) : source;
  const ref = newPhotoRef(from.uri);
  folder();
  await from.copy(new File(Paths.document, ref));
  return ref;
}

export async function writePhoto(ref: string, base64: string): Promise<void> {
  if (!supported || !isManagedPhoto(ref)) return;
  folder();
  const file = new File(Paths.document, ref);
  if (file.exists) return;
  file.create();
  await file.write(base64, { encoding: 'base64' });
}

export function deletePhoto(ref: string): void {
  if (!supported || !isManagedPhoto(ref)) return;
  try {
    const file = new File(Paths.document, ref);
    if (file.exists) file.delete();
  } catch {
    // A leftover file is harmless.
  }
}

export function deleteAllPhotos(): void {
  if (!supported) return;
  const dir = new Directory(Paths.document, PHOTO_DIR);
  if (dir.exists) dir.delete();
}
