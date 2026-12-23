// The phone's own files. iOS may clear a web view's storage, but never these, and they
// are part of the iPhone's backup. In a browser the same calls go to IndexedDB.
import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import type { Files } from './saving.ts';

/** On an iPhone nobody can open this folder in the Files app, so nobody can move things in it by mistake. */
const directory = Directory.Library;

export const gardenFiles: Files = {
  async list() {
    // Listing a missing folder fails like a broken one, so make it first. It fails when the folder is there already.
    await Filesystem.mkdir({ directory, path: 'garden', recursive: true }).catch(() => {});
    return (await Filesystem.readdir({ directory, path: 'garden' })).files.map((file) => file.name);
  },
  async read(name) {
    return (await Filesystem.readFile({ directory, path: `garden/${name}`, encoding: Encoding.UTF8 })).data as string;
  },
  async write(name, text) {
    await Filesystem.writeFile({ directory, path: `garden/${name}`, data: text, encoding: Encoding.UTF8, recursive: true });
  },
};

const photo = (name: string) => ({ directory, path: `photos/${name}.jpg` });

/** Takes a data URL. Without an encoding, the text after its comma is written as the picture it stands for. */
export async function writePhoto(name: string, dataUrl: string): Promise<void> {
  await Filesystem.writeFile({ ...photo(name), data: dataUrl.split(',')[1], recursive: true });
}

/** The picture as base64, without the start of a data URL. */
export async function readPhotoFile(name: string): Promise<string> {
  return (await Filesystem.readFile(photo(name))).data as string;
}

export async function deletePhoto(name: string): Promise<void> {
  await Filesystem.deleteFile(photo(name));
}

/** An address an <img> can show. Never save it: the app's folder moves with every update. */
export async function photoUrl(name: string): Promise<string> {
  if (Capacitor.isNativePlatform()) return Capacitor.convertFileSrc((await Filesystem.getUri(photo(name))).uri);
  return `data:image/jpeg;base64,${await readPhotoFile(name)}`;
}
