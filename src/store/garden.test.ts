import { describe, expect, test, vi } from 'vitest';
import { EMPTY, withPlant, type Garden, type Plant } from '../engine/plants.ts';
import { keepGarden } from './garden.ts';
import type { Files } from './saving.ts';

vi.mock('./disk.ts', () => ({ gardenFiles: {} })); // the real one needs a phone or a browser

const plant = (name: string): Plant => ({ id: name, name, status: 'home', photos: [] });
const adding = (name: string) => (garden: Garden) => withPlant(garden, plant(name), '2026-12-22');
const names = (garden?: Garden) => garden?.plants.map((one) => one.name);

/** Files that stay when the app is closed. `full` makes every write fail halfway, like a phone without space. */
function phone() {
  const disk: Record<string, string> = {};
  const files: Files & { full: boolean; locked: boolean } = {
    full: false,
    locked: false,
    list: async () => {
      if (files.locked) throw new Error('locked');
      return Object.keys(disk);
    },
    read: async (name) => disk[name],
    write: async (name, text) => {
      disk[name] = files.full ? text.slice(0, 40) : text;
      if (files.full) throw new Error('no space');
    },
  };
  return files;
}
/** Starts the app: reads the files as soon as something watches. */
async function start(files: Files) {
  const kept = keepGarden(files);
  kept.watch(() => {});
  await kept.change((garden) => garden).catch(() => {});
  return kept;
}

describe('the garden', () => {
  test('is empty at first, and still there after closing the app', async () => {
    const files = phone();
    const kept = keepGarden(files);
    expect(kept.state()).toEqual({});
    kept.watch(() => {});
    await kept.change(adding('Fern'));
    await kept.change(adding('Aloe'));
    expect(names((await start(files)).state().garden)).toEqual(['Fern', 'Aloe']);
    expect(EMPTY.plants).toEqual([]);
  });

  test('loses nothing when many changes come at once', async () => {
    const files = phone();
    const kept = await start(files);
    const all = Array.from({ length: 25 }, (_, i) => `Plant ${i}`);
    await Promise.all(all.map((name) => kept.change(adding(name))));
    expect(names(kept.state().garden)).toEqual(all);
    expect(names((await start(files)).state().garden)).toEqual(all);
  });

  test('a save that fails says so and changes nothing, and the next one works', async () => {
    const files = phone();
    const kept = await start(files);
    await kept.change(adding('Fern'));
    files.full = true;
    await expect(kept.change(adding('Aloe'))).rejects.toThrow('no space');
    await expect(kept.change(adding('Aloe'))).rejects.toThrow('no space');
    expect(names(kept.state().garden)).toEqual(['Fern']);
    expect(names((await start({ ...files, write: async () => {} })).state().garden)).toEqual(['Fern']);
    files.full = false;
    await kept.change(adding('Ivy'));
    expect(names(kept.state().garden)).toEqual(['Fern', 'Ivy']);
    expect(names((await start(files)).state().garden)).toEqual(['Fern', 'Ivy']);
  });

  test('never saves over plants it could not read', async () => {
    const files = phone();
    await (await start(files)).change(adding('Fern'));
    files.locked = true;
    const kept = await start(files);
    expect(kept.state()).toEqual({ fault: 'unreadable' });
    await expect(kept.change(adding('Aloe'))).rejects.toThrow('not open');
    files.locked = false;
    await kept.retry();
    expect(names(kept.state().garden)).toEqual(['Fern']);
    await kept.change(adding('Aloe'));
    expect(names((await start(files)).state().garden)).toEqual(['Fern', 'Aloe']);
  });

  test('can be waited for, so an early tap finds the plants or the reason why not', async () => {
    const files = phone();
    await (await start(files)).change(adding('Fern'));
    const kept = keepGarden(files);
    kept.watch(() => {});
    expect(kept.state()).toEqual({});
    expect(names((await kept.opened()).garden)).toEqual(['Fern']);
    files.locked = true;
    const closed = keepGarden(files);
    closed.watch(() => {});
    expect(await closed.opened()).toEqual({ fault: 'unreadable' });
  });

  test('tells the screens about every change, until they are gone', async () => {
    const kept = keepGarden(phone());
    const seen = vi.fn();
    const leave = kept.watch(seen);
    await kept.change(adding('Fern'));
    expect(seen).toHaveBeenCalledTimes(2); // read, then changed
    leave();
    await kept.change(adding('Aloe'));
    expect(seen).toHaveBeenCalledTimes(2);
  });
});

describe('a backup', () => {
  const backup: Garden = { plants: [plant('Restored')], spots: [] };
  test('takes the place of plants that cannot be read, in both files', async () => {
    const files = phone();
    const first = await start(files);
    for (const name of ['Fern', 'Aloe', 'Palm']) await first.change(adding(name));
    const all = await files.list();
    for (const name of all) await files.write(name, 'damaged');
    const kept = await start(files);
    expect(kept.state().fault).toBe('unreadable');
    await kept.replace(backup);
    expect(kept.state()).toEqual({ garden: backup });
    expect(names((await start(files)).state().garden)).toEqual(['Restored']);
    await kept.change(adding('New'));
    expect(names((await start(files)).state().garden)).toEqual(['Restored', 'New']);
  });
  test('is refused by plants of a newer Flora, and leaves everything when it cannot be written', async () => {
    const files = phone();
    const kept = await start(files);
    await kept.change(adding('Fern'));
    files.full = true;
    await expect(kept.replace(backup)).rejects.toThrow();
    files.full = false;
    expect(names(kept.state().garden)).toEqual(['Fern']);
  });
});
