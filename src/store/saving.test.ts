import { describe, expect, test } from 'vitest';
import { FORMAT, load, LoadError, save, type Files } from './saving.ts';

/** Files in memory. `cut` stops the next write after that many letters, as when the phone switches off. */
function memory(disk: Record<string, string> = {}) {
  const files: Files & { disk: Record<string, string>; cut?: number; locked?: boolean } = {
    disk,
    list: async () => Object.keys(disk),
    read: async (name) => {
      if (files.locked) throw new Error('locked');
      return disk[name];
    },
    write: async (name, text) => {
      const { cut } = files;
      files.cut = undefined;
      disk[name] = text.slice(0, cut);
      if (cut !== undefined) throw new Error('switched off');
    },
  };
  return files;
}
const fault = (promise: Promise<unknown>) => promise.then(() => 'none', (error) => (error instanceof LoadError ? error.fault : 'another error'));

describe('saving in two files', () => {
  test('nothing was ever saved', async () => {
    expect(await load(memory())).toEqual({ number: 0 });
  });

  test('the newest save comes back, and the one before stays on the phone', async () => {
    const files = memory();
    for (let number = 1; number <= 5; number++) await save(files, number, `state ${number}`);
    expect(await load(files)).toEqual({ number: 5, data: 'state 5' });
    expect(Object.keys(files.disk)).toHaveLength(2);
    expect(Object.values(files.disk).join()).toContain('state 4');
  });

  test('cut off after any letter, the save before is still whole', async () => {
    const data = { plants: [{ name: 'Monstera “Thai” 🌿' }], spots: [] };
    const whole = memory();
    await save(whole, 3, data);
    const words = whole.disk['garden-1.json'];
    expect(words).toMatch(/^[\x20-\x7e]+$/); // no letter takes two bytes, so none can be cut in half
    const { length } = words;
    for (let cut = 0; cut < length; cut++) {
      const files = memory();
      await save(files, 1, 'older');
      await save(files, 2, 'the last good one');
      files.cut = cut;
      await expect(save(files, 3, data)).rejects.toThrow('switched off');
      expect(await load(files), `cut after ${cut} letters`).toEqual({ number: 2, data: 'the last good one' });
      // The next save repairs the torn file.
      await save(files, 3, data);
      expect(await load(files)).toEqual({ number: 3, data });
    }
  });

  test('the very first save cut off: there is nothing to lose, so it starts empty', async () => {
    const files = memory();
    files.cut = 12;
    await expect(save(files, 1, 'first')).rejects.toThrow();
    expect(await load(files)).toEqual({ number: 0 });
  });

  test('says so when files are there but cannot be read, instead of starting empty', async () => {
    const files = memory();
    await save(files, 1, 'something');
    files.locked = true;
    expect(await fault(load(files))).toBe('unreadable');
    expect(await fault(load(memory({ 'garden-0.json': '{"form', 'garden-1.json': '' })))).toBe('unreadable');
    expect(await fault(load({ ...memory(), list: () => Promise.reject(new Error('no folder')) }))).toBe('unreadable');
  });

  test('does not touch data from a newer Flora', async () => {
    const newer = JSON.stringify({ format: FORMAT + 1, number: 8, data: 'from the future' });
    expect(await fault(load(memory({ 'garden-0.json': newer })))).toBe('newer');
  });

  test('ignores files that are not its own', async () => {
    expect(await load(memory({ photos: '', 'garden-0.json.tmp': 'x' }))).toEqual({ number: 0 });
  });
});
