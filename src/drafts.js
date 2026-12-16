import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory, File, Paths } from 'expo-file-system';
import { randomUUID } from 'expo-crypto';

const key = 'temu.barang.drafts.v1';

export function emptyDraft() {
  return {
    id: randomUUID(),
    title: '',
    place: '',
    note: '',
    photoUri: '',
    coords: null,
    updatedAt: '',
  };
}

export async function readDrafts() {
  const raw = await AsyncStorage.getItem(key);
  return raw ? JSON.parse(raw) : [];
}

export function writeDrafts(items) {
  return AsyncStorage.setItem(key, JSON.stringify(items));
}

export async function preservePhoto(uri) {
  const folder = new Directory(Paths.document, 'temu-photos');
  folder.create({ intermediates: true, idempotent: true });
  const destination = new File(folder, randomUUID() + '.jpg');
  await new File(uri).copy(destination);
  return destination.uri;
}

export function removePhoto(uri) {
  if (!uri) return;
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch {
    // Data utama tetap tersimpan jika bersih-bersih berkas lama gagal.
  }
}

export async function encodePhoto(uri) {
  const file = new File(uri);
  if (!file.exists) throw new Error('Berkas foto sudah tidak tersedia.');
  if (file.size > 1_500_000) {
    throw new Error(
      'Foto melebihi 1,5 MB. Ambil ulang dengan jarak wajar.',
    );
  }
  return 'data:image/jpeg;base64,' + (await file.base64());
}
