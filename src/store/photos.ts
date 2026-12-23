// Your own photos: made smaller, kept as two files each, and shown again.
import { useEffect, useReducer } from 'react';
import { newId, takenOn, type Day, type Photo } from '../engine/plants.ts';
import type { PhotoFile } from '../engine/backup.ts';
import { deletePhoto, photoUrl, readPhotoFile, writePhoto } from './disk.ts';

/** Longest side in pixels, enough for the whole width of an iPhone's screen. */
const LONGEST = 1600;
/** A square for lists and the photo strip, sharp at 96 points on the screen. */
const SMALL = 288;
/** Where a camera leaves its notes. */
const START = 256 * 1024;

/** A photo that is not saved yet. Both sizes are data URLs, so the screen can show them at once. */
export interface NewPhoto extends Photo {
  large: string;
  small: string;
}

/** Fails when this is not a picture the phone can open. Drawing it again also drops the place it was taken. */
export async function readPhoto(file: File, today: Day): Promise<NewPhoto> {
  const taken = takenOn(new Uint8Array(await file.slice(0, START).arrayBuffer()));
  const url = URL.createObjectURL(file);
  const canvases: HTMLCanvasElement[] = [];
  try {
    const image = new Image();
    await new Promise((done, failed) => {
      image.onload = done;
      image.onerror = failed;
      image.src = url;
    });
    const { naturalWidth: width, naturalHeight: height } = image;
    const scale = Math.min(1, LONGEST / Math.max(width, height));
    const large = draw(image, [0, 0, width, height], Math.round(width * scale), Math.round(height * scale));
    const side = Math.min(large.width, large.height);
    const small = draw(large, [(large.width - side) / 2, (large.height - side) / 2, side, side], SMALL, SMALL);
    canvases.push(large, small);
    // A camera with a wrong clock may say tomorrow.
    return { id: newId(), on: taken && taken < today ? taken : today, large: jpeg(large), small: jpeg(small) };
  } finally {
    URL.revokeObjectURL(url);
    for (const canvas of canvases) canvas.width = 0; // iOS counts them all against one limit until they are cleaned up
  }
}

function draw(from: CanvasImageSource, part: [number, number, number, number], width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [width, height];
  const context = canvas.getContext('2d')!;
  context.imageSmoothingQuality = 'high';
  context.fillStyle = '#ffffff'; // a see-through picture would turn black
  context.fillRect(0, 0, width, height);
  context.drawImage(from, ...part, 0, 0, width, height);
  return canvas;
}

function jpeg(canvas: HTMLCanvasElement): string {
  const url = canvas.toDataURL('image/jpeg', 0.82);
  if (!url.startsWith('data:image/jpeg')) throw new Error('Could not draw the photo');
  return url;
}

/** Writes the files. Save the plant after this, so it never points at a photo that is not there. */
export async function keepPhotos(photos: NewPhoto[]): Promise<Photo[]> {
  for (const { id, large, small } of photos) {
    await writePhoto(id, large);
    await writePhoto(`${id}-small`, small);
  }
  return photos.map(({ id, on }) => ({ id, on }));
}

/** Call this once the plant is saved without them. A file that will not go only takes a little space. */
export async function dropPhotos(photos: Photo[]): Promise<void> {
  await Promise.allSettled(photos.flatMap(({ id }) => [deletePhoto(id), deletePhoto(`${id}-small`)]));
}

const urls = new Map<string, string>();

/** For a backup: both sizes, and back again. */
export const photoFile = async (id: string): Promise<PhotoFile> => ({ id, large: await readPhotoFile(id), small: await readPhotoFile(`${id}-small`) });
export async function putPhoto({ id, large, small }: PhotoFile): Promise<void> {
  for (const [name, data] of [[id, large], [`${id}-small`, small]]) {
    await writePhoto(name, `data:image/jpeg;base64,${data}`);
    urls.delete(name); // it may have been looked for in vain
  }
}
/** A saved photo to draw on a card, or nothing when it is not there. As data, so the canvas may be saved again. */
export const photoData = (name: string): Promise<string | undefined> =>
  readPhotoFile(name).then(
    (data) => `data:image/jpeg;base64,${data}`,
    () => undefined,
  );

/** The address of a saved photo, or nothing for the moment it takes to find it. */
export function usePhoto(name: string | undefined): string | undefined {
  const [, redraw] = useReducer((count: number) => count + 1, 0);
  useEffect(() => {
    if (!name || urls.has(name)) return;
    let gone = false;
    photoUrl(name).then(
      (url) => {
        urls.set(name, url);
        if (!gone) redraw();
      },
      () => {
        urls.set(name, ''); // it is not there, so the plant's other picture is shown
        if (!gone) redraw();
      },
    );
    return () => void (gone = true);
  }, [name]);
  return name && urls.get(name);
}
