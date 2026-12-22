// Keeps one piece of data safe in two files that take turns. A save always goes into
// the older file, so the last good save is never touched: the iPhone's file writer does
// not write all or nothing, and a phone can switch off halfway.

export interface Files {
  /** Names of the files that are there. */
  list(): Promise<string[]>;
  read(name: string): Promise<string>;
  write(name: string, text: string): Promise<void>;
}

/** Raise this when older versions of Flora could not make sense of the data any more. */
export const FORMAT = 1;

interface Save<T> {
  format: number;
  /** Counts the saves. Its last bit says which file it is in. */
  number: number;
  data: T;
}

/** Why the data cannot be opened. In both cases nothing may be saved, because that would replace it. */
export type LoadFault = 'unreadable' | 'newer';
export class LoadError extends Error {
  readonly fault: LoadFault;
  constructor(fault: LoadFault) {
    super(`Saved data: ${fault}`);
    this.fault = fault;
  }
}

const NAMES = ['garden-0.json', 'garden-1.json'];

/** The newest save that is whole, or nothing when nothing was ever saved. */
export async function load<T>(files: Files): Promise<{ number: number; data?: T }> {
  const there = await files.list().catch(() => {
    throw new LoadError('unreadable');
  });
  const found: Save<T>[] = [];
  let torn = 0;
  for (const name of NAMES.filter((one) => there.includes(one))) {
    const words = await files.read(name).catch(() => {
      throw new LoadError('unreadable'); // it is there, but the phone does not hand it over
    });
    try {
      found.push(JSON.parse(words));
    } catch {
      torn++;
    }
  }
  const newest = found.sort((a, b) => b.number - a.number)[0];
  if (newest) {
    if (newest.format > FORMAT) throw new LoadError('newer');
    return { number: newest.number, data: newest.data };
  }
  if (torn > 1) throw new LoadError('unreadable');
  return { number: 0 }; // nothing yet, or the very first save was cut off
}

/** é becomes \u00e9: the iPhone refuses to read a file that was cut in the middle of such a letter. */
const plainLetters = (json: string) => json.replace(/[\u0080-\uffff]/g, (letter) => `\\u${letter.charCodeAt(0).toString(16).padStart(4, '0')}`);

export async function save<T>(files: Files, number: number, data: T): Promise<void> {
  const whole: Save<T> = { format: FORMAT, number, data };
  await files.write(NAMES[number % 2], plainLetters(JSON.stringify(whole)));
}
