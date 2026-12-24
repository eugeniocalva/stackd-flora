// A backup is one text file: a line with all your plants, a line for each photo, and a last line
// that says it is complete. It comes back from outside the app, so nothing in it is trusted:
// every value is checked, and only fields that Flora knows are taken over.
import type { Entry } from './experiment.ts';
import { ENDS, FINDINGS, MATERIALS, POT_SIZES, STATUSES, type Check, type Day, type Garden, type Measured, type Photo, type Plant, type Spot } from './plants.ts';
import { HOW, type Rescue } from './rescue.ts';
import { CAUSES, LOSSES } from './symptoms.ts';

/** Raise this when older versions of Flora could not make sense of the file any more. */
export const BACKUP = 1;
const APP = 'stackd-flora';
/** The most letters in one line of text. */
const LINE = 500;

export interface Backup {
  on: Day;
  garden: Garden;
  /** The light readings next to a lux meter. */
  log: Entry[];
}
export interface PhotoFile extends Record<'large' | 'small', string> {
  id: string;
}

/** `other` is no backup of Flora, `newer` comes from a later version, `broken` is cut off or was changed. */
export type BackupFault = 'other' | 'newer' | 'broken';
export class BackupError extends Error {
  readonly fault: BackupFault;
  constructor(fault: BackupFault) {
    super(`Backup: ${fault}`);
    this.fault = fault;
  }
}

// ---- Writing

/** One name that is too long, or a number that is none, must not cost you the backup of everything else. */
export const firstLine = ({ on, garden: { plants, spots }, log }: Backup): string => {
  const garden = {
    plants: plants.map((plant) => ({ ...plant, name: plant.name.slice(0, LINE) })),
    spots: spots.map((spot) => ({ ...spot, readings: spot.readings?.filter(({ lux }) => Number.isFinite(lux)) })),
  };
  return JSON.stringify({ app: APP, format: BACKUP, on, garden, log: log.filter((one) => Number.isFinite(one.lux) && Number.isFinite(one.meter)) });
};
export const photoLine = ({ id, large, small }: PhotoFile): string => JSON.stringify({ id, large, small });
export const lastLine = (photos: number): string => JSON.stringify({ end: photos });

// ---- Reading: each of these gives back the value, or fails

type Read<T> = (value: unknown) => T;
function must(fine: boolean): asserts fine {
  if (!fine) throw new BackupError('broken');
}
const words =
  (longest: number, form = /^/): Read<string> =>
  (value) => {
    must(typeof value === 'string' && value.length <= longest && form.test(value));
    return value;
  };
const count = (least: number, most: number): Read<number> => (value) => {
  must(typeof value === 'number' && value >= least && value <= most);
  return value;
};
const yesNo: Read<boolean> = (value) => {
  must(typeof value === 'boolean');
  return value;
};
const oneOf = <T extends string>(all: readonly T[]): Read<T> => (value) => {
  must(all.includes(value as T));
  return value as T;
};
const listOf = <T>(read: Read<T>, most = 20_000): Read<T[]> => (value) => {
  must(Array.isArray(value) && value.length <= most);
  return value.map(read);
};
type Fields<T> = { [K in keyof T]-?: undefined extends T[K] ? [Read<NonNullable<T[K]>>] : Read<T[K]> };
/** In [brackets]: may be missing. */
const shape = <T extends object>(fields: Fields<T>): Read<T> => (value) => {
  must(typeof value === 'object' && value !== null && !Array.isArray(value));
  const from = value as Record<string, unknown>;
  const made: Record<string, unknown> = {};
  for (const [name, read] of Object.entries(fields) as [string, Read<unknown> | [Read<unknown>]][]) {
    const given = Object.hasOwn(from, name) ? from[name] : undefined;
    if (!Array.isArray(read)) made[name] = read(given);
    else if (given !== undefined && given !== null) made[name] = read[0](given);
  }
  return made as T;
};

/** Also the name of a photo's files, so it must never lead out of their folder. */
const id = words(64, /^[\w-]+$/);
const day: Read<Day> = (value) => {
  const on = words(10, /^\d{4}-\d\d-\d\d$/)(value);
  const at = new Date(`${on}T00:00:00Z`);
  must(!Number.isNaN(at.getTime()) && at.toISOString().startsWith(on));
  return on;
};
const moment: Read<string> = (value) => {
  const at = words(40)(value);
  must(!Number.isNaN(Date.parse(at)));
  return at;
};
const line = words(LINE);
const lux = count(0, 1_000_000);

const photo = shape<Photo>({ id, on: day });
const check = shape<Check>({ id, on: day, found: oneOf(FINDINGS), weathered: [(value) => (must(value === true), true)] });
const rescue = shape<Rescue>({
  id,
  cause: oneOf(CAUSES),
  on: day,
  done: [listOf(words(40), 50)],
  looks: [listOf(shape<NonNullable<Rescue['looks']>[number]>({ on: day, how: oneOf(HOW) }))],
  end: [shape<NonNullable<Rescue['end']>>({ on: day, how: oneOf(['recovered', 'lost', 'stopped']) })],
});
const plant = shape<Plant>({
  id,
  name: line,
  species: [line],
  guide: [id],
  status: oneOf(STATUSES),
  spot: [id],
  potSize: [oneOf(POT_SIZES)],
  material: [oneOf(MATERIALS)],
  photos: listOf(photo),
  cover: [id],
  notes: [words(20_000)],
  checks: [listOf(check)],
  movedOn: [day],
  coldOk: [count(-60, 60)],
  fine: [listOf(day)],
  rescues: [listOf(rescue)],
  cultivar: [line],
  gotOn: [day],
  seller: [line],
  price: [line],
  cuttings: [count(0, 100_000)],
  end: [shape<NonNullable<Plant['end']>>({ why: oneOf(ENDS), on: day, cause: [oneOf(LOSSES)] })],
});
const spot = shape<Spot>({ id, name: line, outdoors: yesNo, rain: [yesNo], since: [day], readings: [listOf(shape<Measured>({ id, at: moment, lux }))] });
const garden = shape<Garden>({ plants: listOf(plant), spots: listOf(spot) });
const any = count(-1e12, 1e12);
const entry = shape<Entry>({
  at: moment, spot: line, meter: lux, lux: any, spread: any, steady: yesNo, model: line,
  aperture: any, exposure: any, iso: any, offset: any, brightness: [any], luma: [any],
});

const twice = (ids: string[]) => new Set(ids).size < ids.length;

function parse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    throw new BackupError('broken');
  }
}

/** Whether a file can be a backup at all, from its first letters. */
export const looksRight = (start: string): boolean => start.startsWith(`{"app":"${APP}",`);

export function readFirst(text: string): Backup {
  if (!looksRight(text)) throw new BackupError('other');
  const head = parse(text) as { format?: unknown };
  if (typeof head.format === 'number' && head.format > BACKUP) throw new BackupError('newer');
  const found = shape<Backup>({ on: day, garden, log: listOf(entry) })(head);
  const { plants, spots } = found.garden;
  must(![plants, spots, plants.flatMap(({ photos }) => photos)].some((all) => twice(all.map((one) => one.id))));
  return found;
}

/** Base64 of a JPEG. */
const picture = words(20_000_000, /^\/9j\/[A-Za-z0-9+/]+={0,2}$/);
/** One photo, or the number of photos in the last line. */
export function readNext(text: string): PhotoFile | { end: number } {
  const found = parse(text);
  if (typeof found === 'object' && found && 'end' in found) return shape<{ end: number }>({ end: count(0, 1_000_000) })(found);
  return shape<PhotoFile>({ id, large: picture, small: picture })(found);
}
