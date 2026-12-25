import { useState, type ReactNode } from 'react';
import type { Day } from '../engine/plants.ts';
import { readPhoto, type NewPhoto } from '../store/photos.ts';
import { text } from '../text/en.ts';

interface Props {
  className: string;
  /** What VoiceOver calls it. */
  label?: string;
  today: Day;
  /** Several at once, for a plant with a past. */
  multiple?: boolean;
  add: (photos: NewPhoto[]) => void | Promise<void>;
  /** Some could not be opened. */
  failed: (failed: boolean) => void;
  /** Opening a large photo takes a moment. */
  opening?: (busy: boolean) => void;
  /** The page it leads to, so Back can find it again. */
  opens?: string;
  children: ReactNode;
}

/** The iPhone itself asks: take a photo, or choose one. So Flora never sees your photo library. */
export function PhotoInput({ className, label = text.photo.add, today, multiple, add, failed, opening, opens, children }: Props) {
  const [busy, setBusy] = useState(false);
  async function read(files: File[]) {
    if (!files.length) return;
    setBusy(true);
    opening?.(true);
    failed(false);
    const photos: NewPhoto[] = [];
    // One after another, because a dozen large photos at once may be too much for the phone.
    for (const file of files) await readPhoto(file, today).then((photo) => photos.push(photo), () => failed(true));
    if (photos.length) await add(photos);
    setBusy(false);
    opening?.(false);
  }
  return (
    <label className={`${className} picker`} aria-busy={busy}>
      <input
        type="file"
        accept="image/*"
        multiple={multiple}
        disabled={busy}
        aria-label={label}
        data-opens={opens}
        onChange={(event) => {
          void read([...event.target.files!]);
          event.target.value = ''; // so the same photo can be chosen again
        }}
      />
      {busy ? text.photo.opening : children}
    </label>
  );
}
