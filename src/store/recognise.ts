// Lets the plant model look at new photos, one at a time, and remembers what it said for as long as the photo is around.
import { useEffect, useMemo, useReducer, useState } from 'react';
import { suggestions } from '../library/recognise.ts';
import type { Eye } from '../native/recognise.ts';
import type { NewPhoto } from './photos.ts';

const seen = new WeakMap<NewPhoto, Float32Array>();
let names: Pick<Eye, 'names' | 'indoor'>;
let eye: Eye | undefined;
let watching = 0;
/** Looking, and closing the model, wait for each other here. It never fails. */
let line: Promise<unknown> = Promise.resolve();

async function look(photo: NewPhoto) {
  if (seen.has(photo)) return;
  // Loaded only now: most days nobody asks for it.
  eye ??= await (await import('../native/recognise.ts')).openEye();
  names = eye;
  const image = new Image();
  image.src = photo.large;
  await image.decode();
  seen.set(photo, eye.name(await eye.look(image)));
}

/** The plants these photos of one plant may show. Lets go of the model, and its memory, when the last screen that asks closes. */
export function useRecognised(photos: NewPhoto[]) {
  const [, redraw] = useReducer((count: number) => count + 1, 0);
  const [tries, retry] = useReducer((count: number) => count + 1, 0);
  const [failed, setFailed] = useState<number>(); // which try
  const ready = photos.every((photo) => seen.has(photo));

  useEffect(() => {
    watching++;
    return () => {
      watching--;
      line = line.then(() => {
        if (watching) return;
        eye?.close();
        eye = undefined;
      });
    };
  }, []);

  useEffect(() => {
    let gone = false;
    for (const photo of photos) {
      if (seen.has(photo)) continue;
      line = line.then(() => (gone ? undefined : look(photo))).then(
        () => gone || redraw(),
        () => gone || setFailed(tries),
      );
    }
    return () => void (gone = true);
  }, [photos, tries]);

  const found = useMemo(() => (ready ? suggestions(names.names, names.indoor, photos.map((photo) => seen.get(photo)!)) : undefined), [photos, ready]);
  return { found, failed: failed === tries, retry };
}
