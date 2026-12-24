// Your plants and where they stand. Plain data and plain functions: this is what the
// phone keeps, so a field may be added later, but none may change its meaning.

import type { Rescue } from './rescue.ts';
import type { Loss } from './symptoms.ts';

export const STATUSES = ['home', 'wishlist', 'ordered', 'past'] as const;
export type Status = (typeof STATUSES)[number];
/** Across the top: up to 10 cm, 11 to 17, 18 to 25, and wider. */
export const POT_SIZES = ['small', 'medium', 'large', 'huge'] as const;
export type PotSize = (typeof POT_SIZES)[number];
export const MATERIALS = ['plastic', 'terracotta', 'glazed', 'selfWatering'] as const;
export type Material = (typeof MATERIALS)[number];
export const ENDS = ['died', 'given', 'sold', 'other'] as const;
export type End = (typeof ENDS)[number];

/** A day such as "2026-12-22", without a time, so it is the same day in every time zone. */
export type Day = string;

export interface Photo {
  /** Also the name of its two files. */
  id: string;
  on: Day;
}

/** What you found when you looked at a plant. It got water every time, unless it was still moist. */
export const FINDINGS = ['dry', 'parched', 'unseen', 'moist'] as const;
export type Finding = (typeof FINDINGS)[number];
export interface Check {
  id: string;
  on: Day;
  /** `parched` is bone dry. `unseen` means it was watered without a look at the soil. */
  found: Finding;
  /** Rain or heat changed how long the soil took, so this says nothing about the pot. */
  weathered?: true;
}

/** The light in a spot, once measured. */
export interface Measured {
  id: string;
  /** ISO time. */
  at: string;
  /** Our best estimate, adjusted to a lux meter if there was one. */
  lux: number;
}

export interface Spot {
  id: string;
  name: string;
  /** A balcony, a terrace or a window sill outside. */
  outdoors: boolean;
  /** Outdoors only: whether rain reaches the pots. Missing until you say so. */
  rain?: boolean;
  /** When you last said it is indoors or outdoors after all. What Flora learned here before no longer counts. */
  since?: Day;
  /** In the order they were taken. */
  readings?: Measured[];
}

export interface Plant {
  id: string;
  /** What you call it. */
  name: string;
  /** Scientific name, or only the genus. Missing when nobody knows what it is. */
  species?: string;
  /** The id of our care guide, when there is one for exactly this plant. */
  guide?: string;
  status: Status;
  /** The id of a spot. */
  spot?: string;
  potSize?: PotSize;
  material?: Material;
  photos: Photo[];
  /** The id of the photo to show first. Otherwise that is the newest. */
  cover?: string;
  notes?: string;
  /** In the order you noted them, which is not always the order of their days. */
  checks?: Check[];
  /** When it last went to another spot or pot. What Flora learned before that no longer counts. */
  movedOn?: Day;
  /** °C. Nights down to this are fine outside, you said. */
  coldOk?: number;
  /** The days you said it looks fine, while it settled in. */
  fine?: Day[];
  /** Oldest first. At most the last one is still open. */
  rescues?: Rescue[];

  /** For collectors. All of it is optional. */
  cultivar?: string;
  gotOn?: Day;
  seller?: string;
  /** As you typed it, with its currency. */
  price?: string;
  cuttings?: number;

  /** For a past plant: when it went, and why. `cause` is what killed it, if you know. */
  end?: { why: End; on: Day; cause?: Loss };
}

/** What you choose first when you add a plant. By hand it is only a name. */
export type Kind = Pick<Plant, 'name' | 'species' | 'guide'>;

export interface Garden {
  plants: Plant[];
  spots: Spot[];
}

export const EMPTY: Garden = { plants: [], spots: [] };

export const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (byte) => byte.toString(16).padStart(2, '0')).join('');

const two = (value: number) => String(value).padStart(2, '0');
export const dayOf = (now: Date): Day => `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
/** Counted in Greenwich, where every day has 24 hours. */
export const daysBetween = (from: Day, to: Day): number => (Date.parse(to) - Date.parse(from)) / 86_400_000;
export const addDays = (day: Day, days: number): Day => new Date(Date.parse(day) + days * 86_400_000).toISOString().slice(0, 10);

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, 'en', { numeric: true });

/** The plants at home by spot, from A to Z. Those without a spot come last, and empty spots are listed too. */
export function bySpot({ plants, spots }: Garden): { spot?: Spot; plants: Plant[] }[] {
  const home = plants.filter((plant) => plant.status === 'home').sort(byName);
  const known = new Set(spots.map((spot) => spot.id));
  const lost = home.filter((plant) => !plant.spot || !known.has(plant.spot));
  return [
    ...[...spots].sort(byName).map((spot) => ({ spot, plants: home.filter((plant) => plant.spot === spot.id) })),
    ...(lost.length ? [{ plants: lost }] : []),
  ];
}

/** Plants of one status. Past plants come newest first, the others from A to Z. */
export function withStatus(plants: Plant[], status: Status): Plant[] {
  const found = plants.filter((plant) => plant.status === status).sort(byName);
  return status === 'past' ? found.sort((a, b) => (b.end?.on ?? '').localeCompare(a.end?.on ?? '')) : found;
}

/** "Monstera", or "Monstera 2" when you already have one of that name. */
export function freeName(name: string, plants: Plant[]): string {
  const taken = new Set(plants.filter((plant) => plant.status !== 'past').map((plant) => plant.name.trim().toLowerCase()));
  let free = name;
  for (let i = 2; taken.has(free.toLowerCase()); i++) free = `${name} ${i}`;
  return free;
}

/** Whether a name is only what the kind of plant is called, perhaps with a number. Then it may change with the kind. */
export const isNameOf = (name: string, kind: string) => name.startsWith(kind) && /^( \d+)?$/.test(name.slice(kind.length));

/** Filling in a spot or pot for the first time is no move: it was there all along. */
const hasMoved = (from: Plant, to: Plant) => (['spot', 'potSize', 'material'] as const).some((field) => from[field] && to[field] && from[field] !== to[field]);

/** Adds a plant, or replaces the one with the same id. That one keeps its photos, checks and rescue plans: some may have been added since the form was opened. */
export function withPlant({ plants, spots }: Garden, plant: Plant, today: Day): Garden {
  const there = plants.some((one) => one.id === plant.id);
  const update = (one: Plant): Plant => {
    const { photos, cover, checks, fine } = one;
    // A plan ends with the plant.
    const how = plant.end?.why === 'died' ? 'lost' : 'stopped';
    const rescues = plant.status === 'home' ? one.rescues : one.rescues?.map((rescue) => (rescue.end ? rescue : { ...rescue, end: { on: today, how } as const }));
    // One that was with someone else starts again too, unless you only corrected a mistake of today.
    const isBack = one.status === 'past' && plant.status === 'home' && one.end?.on !== today;
    const movedOn = isBack || hasMoved(one, plant) ? today : one.movedOn;
    return { ...plant, photos, cover, checks, fine, rescues, ...(movedOn && { movedOn }) };
  };
  return { spots, plants: there ? plants.map((one) => (one.id === plant.id ? update(one) : one)) : [...plants, plant] };
}

export const withoutPlant = ({ plants, spots }: Garden, id: string): Garden => ({ spots, plants: plants.filter((plant) => plant.id !== id) });

/** Changes one plant as it is now, not as it was when the screen was drawn. */
export const changePlant = (garden: Garden, id: string, change: (plant: Plant) => Plant): Garden => ({
  ...garden,
  plants: garden.plants.map((plant) => (plant.id === id ? change(plant) : plant)),
});

/** Oldest first. Two of the same day stay in the order you noted them. */
export const inOrder = (checks: Check[] = []): Check[] => checks.toSorted((a, b) => a.on.localeCompare(b.on));

/** Adds a check, or replaces the one with the same id. */
export const withCheck = (garden: Garden, id: string, check: Check): Garden =>
  changePlant(garden, id, ({ checks = [], ...plant }) => ({
    ...plant,
    checks: checks.some((one) => one.id === check.id) ? checks.map((one) => (one.id === check.id ? check : one)) : [...checks, check],
  }));

export const withoutCheck = (garden: Garden, id: string, check: string): Garden =>
  changePlant(garden, id, ({ checks = [], ...plant }) => ({ ...plant, checks: checks.filter((one) => one.id !== check) }));

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** The spot of that name when there is one, so nobody ends up with two kitchens. */
export const spotCalled = (name: string, spots: Spot[]): Spot | undefined => spots.find((spot) => sameName(spot.name, name));

/** Adds a spot, or replaces the one with the same id. That one keeps its readings. */
export function withSpot({ plants, spots }: Garden, spot: Spot, today?: Day): Garden {
  const there = spots.some((one) => one.id === spot.id);
  const update = (one: Spot): Spot => {
    const since = today && one.outdoors !== spot.outdoors ? today : one.since;
    return { ...spot, readings: one.readings, ...(since && { since }) };
  };
  return { plants, spots: there ? spots.map((one) => (one.id === spot.id ? update(one) : one)) : [...spots, spot] };
}

const changeReadings = ({ plants, spots }: Garden, id: string, change: (readings: Measured[]) => Measured[]): Garden => ({
  plants,
  spots: spots.map((spot) => (spot.id === id ? { ...spot, readings: change(spot.readings ?? []) } : spot)),
});
export const withReading = (garden: Garden, id: string, reading: Measured) => changeReadings(garden, id, (readings) => [...readings, reading]);
export const withoutReading = (garden: Garden, id: string, reading: string) => changeReadings(garden, id, (readings) => readings.filter((one) => one.id !== reading));

/** Its plants stay, without a spot. */
export const withoutSpot = ({ plants, spots }: Garden, id: string): Garden => ({
  spots: spots.filter((spot) => spot.id !== id),
  plants: plants.map(({ spot, ...plant }) => (spot && spot !== id ? { ...plant, spot } : plant)),
});

/** Newest first. Two of the same day stay in the order they were added, the later one first. */
export const newestFirst = (photos: Photo[]): Photo[] => photos.toReversed().sort((a, b) => b.on.localeCompare(a.on));

export const coverOf = (plant: Pick<Plant, 'photos' | 'cover'>): Photo | undefined => plant.photos.find((photo) => photo.id === plant.cover) ?? newestFirst(plant.photos)[0];

/** No name is longer, also when it comes from a search. */
export const LONGEST_NAME = 80;

/** A plant that is not past has no end, and one that is not at home has no spot or pot. */
export function tidy(plant: Plant, today: Day): Plant {
  const { spot, potSize, material, end, ...rest } = plant;
  const left = end ?? { why: 'other', on: today };
  const clean: Plant = { ...rest, ...(plant.status === 'home' && { spot, potSize, material }), ...(plant.status === 'past' && { end: left.why === 'died' ? left : { why: left.why, on: left.on } }) };
  const trimmed = Object.entries(clean).map(([field, value]) => [field, typeof value === 'string' ? value.trim() : value]);
  // Empty fields are left out, so the file only holds what you filled in.
  return Object.fromEntries(trimmed.filter(([, value]) => value !== undefined && value !== '')) as Plant;
}

/**
 * The day a photo was taken, from the notes the camera leaves near the start of the file
 * ("2026:05:14 09:30:11"). The earliest one counts: later ones say when it was edited.
 */
export function takenOn(start: Uint8Array): Day | undefined {
  const words = new TextDecoder('latin1').decode(start);
  const days = [...words.matchAll(/((?:19|20)\d\d):(0[1-9]|1[0-2]):(0[1-9]|[12]\d|3[01]) [0-2]\d:[0-5]\d:[0-5]\d/g)].map(([, year, month, date]) => `${year}-${month}-${date}`);
  return days.sort()[0];
}
