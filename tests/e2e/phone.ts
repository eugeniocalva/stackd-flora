// Looks into the files the app keeps, and spoils them. In a browser they are entries in a database.
import type { Page } from '@playwright/test';
import type { Garden } from '../../src/engine/plants.ts';

const FOLDER = '/LIBRARY/garden';
/** A picture of the app, opened alone: the same address, but no app that writes files at the same time. */
const ASIDE = '/plants/monstera-deliciosa-small.webp';

/** Every file by its path. None when the app has not started to keep files. */
export const files = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<Record<string, string>>((done, failed) => {
        const request = indexedDB.open('Disc');
        let tooEarly = false;
        request.onupgradeneeded = () => {
          tooEarly = true;
          request.transaction!.abort(); // else it stays behind without a table, and the app cannot use it
        };
        request.onerror = () => (tooEarly ? done({}) : failed(request.error));
        request.onsuccess = () => {
          const all = request.result.transaction('FileStorage').objectStore('FileStorage').getAll();
          all.onsuccess = () => {
            request.result.close();
            done(Object.fromEntries(all.result.filter((file) => file.type === 'file').map((file) => [file.path, file.content])));
          };
        };
      }),
  );

export const photosOf = async (page: Page) => Object.keys(await files(page)).filter((path) => path.startsWith('/LIBRARY/photos/'));

/** Puts these texts in the two garden files, then starts the app. */
export async function openWith(page: Page, garden: string[]) {
  await page.goto(ASIDE);
  await page.evaluate(
    ([folder, ...texts]) =>
      new Promise<void>((done, failed) => {
        const request = indexedDB.open('Disc', 1);
        request.onerror = () => failed(request.error);
        // The same table the app makes.
        request.onupgradeneeded = () => request.result.createObjectStore('FileStorage', { keyPath: 'path' }).createIndex('by_folder', 'folder');
        request.onsuccess = () => {
          const change = request.result.transaction('FileStorage', 'readwrite');
          const table = change.objectStore('FileStorage');
          table.put({ path: folder, folder: '/LIBRARY', type: 'directory', size: 0, ctime: 0, mtime: 0 });
          texts.forEach((content, i) => table.put({ path: `${folder}/garden-${i}.json`, folder, type: 'file', size: content.length, ctime: 0, mtime: 0, content }));
          change.oncomplete = () => {
            request.result.close();
            done();
          };
        };
      }),
    [FOLDER, ...garden],
  );
  await page.goto('/');
}

export const saved = (data: Garden, number = 2, format = 1) => JSON.stringify({ format, number, data });

/** While it is full, nothing can be written, or nothing in this folder. */
export const fill = (page: Page, full: boolean, folder = '') =>
  page.evaluate(
    ([now, start]) => {
      const table = IDBObjectStore.prototype as IDBObjectStore & { real?: IDBObjectStore['put'] };
      const real = (table.real ??= table.put);
      table.put = function (file, ...key) {
        if (now && file.path.startsWith(start)) throw new DOMException('No space', 'QuotaExceededError');
        return real.call(this, file, ...key);
      };
    },
    [full, folder] as const,
  );

/** A photo as an iPhone takes it: lying on its side, with a note to turn it, and the day it was taken. Red ends up on top. */
export async function cameraPhoto(page: Page, taken = '2025:05:14 09:30:11') {
  const drawn = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [2400, 1200];
    const pen = canvas.getContext('2d')!;
    pen.fillStyle = 'red';
    pen.fillRect(0, 0, 1200, 1200);
    pen.fillStyle = 'blue';
    pen.fillRect(1200, 0, 1200, 1200);
    return canvas.toDataURL('image/jpeg').split(',')[1];
  });
  const plain = Buffer.from(drawn, 'base64');
  const note = Buffer.alloc(38); // two notes: 0x112 says how to turn it, 0x132 when it was taken
  note.write('MM', 0, 'latin1');
  for (const [value, at] of [[42, 2], [2, 8], [0x112, 10], [3, 12], [6, 18], [0x132, 22], [2, 24]]) note.writeUInt16BE(value, at);
  for (const [value, at] of [[8, 4], [1, 14], [20, 26], [38, 30]]) note.writeUInt32BE(value, at);
  const notes = Buffer.concat([Buffer.from('Exif\0\0', 'latin1'), note, Buffer.from(`${taken}\0`, 'latin1')]);
  const start = Buffer.from([0xff, 0xe1, 0, notes.length + 2]);
  return { name: 'IMG_0001.jpg', mimeType: 'image/jpeg', buffer: Buffer.concat([plain.subarray(0, 2), start, notes, plain.subarray(2)]) };
}

/** Stands in for the browser's notifications. `answer` is what you say when it asks. */
export const pretend = (page: Page, answer: NotificationPermission) =>
  page.addInitScript((say) => {
    class Pretend extends EventTarget {
      static permission: NotificationPermission = (localStorage.getItem('said') as NotificationPermission) ?? 'default';
      static requestPermission = async () => {
        localStorage.setItem('said', say);
        return (Pretend.permission = say);
      };
      constructor(heading: string, { body }: NotificationOptions = {}) {
        super();
        if (heading) ((window as unknown as { shown: string[] }).shown ??= []).push(`${heading} | ${body}`);
        (window as unknown as { tap: () => void }).tap = () => this.dispatchEvent(new Event('click'));
      }
      close() {}
    }
    Object.assign(window, { Notification: Pretend, shown: [] });
  }, answer);
export const shown = (page: Page) => page.evaluate(() => (window as unknown as { shown: string[] }).shown);
