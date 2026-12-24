// Saves everything in one file, and puts it back. The file is read twice: first to check all of it,
// and only then to use it, so a damaged one changes nothing.
import { Preferences } from '@capacitor/preferences';
import { BackupError, firstLine, lastLine, looksRight, photoLine, readFirst, readNext, type Backup, type PhotoFile } from '../engine/backup.ts';
import type { Entry } from '../engine/experiment.ts';
import type { Day, Garden, Photo } from '../engine/plants.ts';
import { shareFile } from '../native/share.ts';
import { gardenNow, replaceGarden } from './garden.ts';
import { readLog, writeLog } from './lightLog.ts';
import { dropPhotos, photoFile, putPhoto } from './photos.ts';

const KEY = 'backup-on';
/** No line is longer: two pictures of the size Flora keeps are far below it. */
const LONGEST = 45_000_000;

export const lastBackup = async (): Promise<Day | undefined> => (await Preferences.get({ key: KEY })).value ?? undefined;

const photosIn = ({ plants }: Garden): Photo[] => plants.flatMap(({ photos }) => photos);

/** Gives how many photos could not be read, or nothing when you closed the share sheet. */
export async function saveBackup(garden: Garden, on: Day, progress: (done: number, of: number) => void): Promise<{ missing: number } | undefined> {
  const first = firstLine({ on, garden, log: await readLog() });
  readFirst(first); // better to fail now than on the day you need it
  const photos = photosIn(garden);
  let kept = 0;
  async function* lines() {
    yield `${first}\n`;
    for (const [i, { id }] of photos.entries()) {
      progress(i, photos.length);
      const files = await photoFile(id).catch(() => undefined);
      if (!files) continue;
      yield `${photoLine(files)}\n`;
      kept++;
    }
    yield `${lastLine(kept)}\n`;
  }
  if (!(await shareFile(`Flora backup ${on}.txt`, lines()))) return undefined;
  await Preferences.set({ key: KEY, value: on });
  return { missing: photos.length - kept };
}

/** The lines of a file, without ever holding all of it. */
async function* linesOf(file: Blob): AsyncGenerator<string> {
  if (!looksRight(await file.slice(0, 200).text())) throw new BackupError('other');
  const reader = file.stream().getReader();
  const decoder = new TextDecoder();
  let rest = '';
  for (;;) {
    const { done, value } = await reader.read();
    const parts = decoder.decode(value, { stream: !done }).split('\n');
    parts[0] = rest + parts[0];
    rest = parts.pop()!;
    yield* parts;
    if (rest.length > LONGEST) throw new BackupError('broken');
    if (done) break;
  }
  if (rest) yield rest;
}

async function* photosOf(file: Blob): AsyncGenerator<PhotoFile> {
  let count = -1; // the first line holds the plants
  let whole = false;
  for await (const line of linesOf(file)) {
    if (whole) throw new BackupError('broken');
    if (++count === 0) continue;
    const next = readNext(line);
    if ('id' in next) yield next;
    else if (next.end === count - 1) whole = true;
    else throw new BackupError('broken');
  }
  if (!whole) throw new BackupError('broken'); // cut off on its way
}

export interface Checked extends Backup {
  photos: number;
  file: Blob;
}
/** Reads all of it and changes nothing. */
export async function checkBackup(file: Blob): Promise<Checked> {
  let first = '';
  for await (const line of linesOf(file)) {
    first = line;
    break;
  }
  const backup = readFirst(first);
  let photos = 0;
  for await (const _ of photosOf(file)) photos++;
  return { ...backup, photos, file };
}

/** Everything in the app makes way for what is in the backup. When it fails, the app stays as it was. */
export async function restoreBackup({ file, garden, log }: Checked): Promise<void> {
  const now = gardenNow().garden;
  const before = now ? photosIn(now) : [];
  const had = new Set(before.map(({ id }) => id));
  const wanted = new Map(photosIn(garden).map((photo) => [photo.id, photo]));
  const written: Photo[] = [];
  try {
    for await (const one of photosOf(file)) {
      const photo = wanted.get(one.id);
      if (!photo || had.has(one.id)) continue; // no plant shows it, or it is here already: a photo never changes
      written.push(photo);
      await putPhoto(one);
    }
    await replaceGarden(garden);
  } catch (error) {
    if (now) await dropPhotos(written); // plants we cannot read may still need theirs
    throw error;
  }
  void dropPhotos(before.filter(({ id }) => !wanted.has(id)));
  const mine: Entry[] = await readLog();
  const all = new Map([...log, ...mine].map((entry) => [entry.at, entry]));
  await writeLog([...all.values()].sort((a, b) => b.at.localeCompare(a.at)));
}
