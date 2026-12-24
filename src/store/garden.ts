// Your plants, in memory and on the phone. A change only shows once it is saved, so
// what you see on the screen is what is still there tomorrow.
import { useSyncExternalStore } from 'react';
import { EMPTY, type Garden } from '../engine/plants.ts';
import { gardenFiles } from './disk.ts';
import { load, LoadError, save, type Files, type LoadFault } from './saving.ts';

/** Neither, until the files are read. */
export interface GardenState {
  garden?: Garden;
  fault?: LoadFault;
}

export function keepGarden(files: Files) {
  let state: GardenState = {};
  let number = 0;
  let last: Promise<unknown> | undefined;
  const watchers = new Set<() => void>();
  function show(next: GardenState) {
    state = next;
    for (const watcher of watchers) watcher();
  }

  async function open() {
    try {
      const found = await load<Garden>(files);
      number = found.number;
      show({ garden: found.data ?? EMPTY });
    } catch (error) {
      show({ fault: error instanceof LoadError ? error.fault : 'unreadable' });
    }
  }

  return {
    state: () => state,
    watch(watcher: () => void) {
      watchers.add(watcher);
      last ??= open(); // the first screen that needs the plants has them read
      return () => void watchers.delete(watcher);
    },
    retry: () => (last = open()),
    /** Waits until the files are read, and has them read if nobody did yet. */
    opened: () => (last ??= open()).then(() => state),
    /** Changes run one after another, each on the result of the one before. Fails when it could not be saved. */
    change(update: (garden: Garden) => Garden): Promise<void> {
      const done = Promise.resolve(last).then(async () => {
        if (!state.garden) throw new Error('The plants are not open'); // saving now would replace them
        const garden = update(state.garden);
        await save(files, number + 1, garden);
        number++;
        show({ garden });
      });
      last = done.catch(() => {});
      return done;
    },
    /** For a backup. The only way to save over plants that cannot be read, and then in both files, so no old one comes back. */
    replace(garden: Garden): Promise<void> {
      const done = Promise.resolve(last).then(async () => {
        if (state.fault === 'newer' || (!state.garden && !state.fault)) throw new Error('The plants are not open');
        const lost = !state.garden;
        await save(files, number + 1, garden);
        number++;
        if (lost) await save(files, number + 1, garden).then(() => number++, () => {}); // the first one is enough
        show({ garden });
      });
      last = done.catch(() => {});
      return done;
    },
  };
}

const kept = keepGarden(gardenFiles);
export const { change: changeGarden, replace: replaceGarden, retry: retryGarden, opened: openedGarden, watch: watchGarden, state: gardenNow } = kept;
export const useGarden = (): GardenState => useSyncExternalStore(kept.watch, kept.state);
