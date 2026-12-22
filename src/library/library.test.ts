// The source check: every fact in the library has to agree with what its sources say.
// evidence.json holds what we read in them, as short codes:
//   nc  NC State: light F full sun, P part shade, D dappled, S deep shade; coldest zone; upkeep; which facts its text covers;
//       `min` is the lowest temperature it gives and `likes` the low end of the range it gives, in °F
//   ga  Georgia: light 1 = 4 h of sun to 4 = 25-75 foot-candles; water 1 moist, 2 surface dry, 3 drier; humidity 1 = 50% or more to 3 = 5-24%
//   ne  Nebraska: low, medium or high light
//   pets  what each list calls the plant or its genus
import { describe, expect, test } from 'vitest';
import { BANDS, type Band } from '../engine/light.ts';
import evidence from './evidence.json';
import { GENERA } from './genera.ts';
import { GUIDES } from './guides.ts';
import { careOfGenus, guideOf, relatives } from './library.ts';
import photos from './photos.json';
import { licenceUrl, photoOf, smallPhotoOf } from './photos.ts';
import { SOURCES, sourcesOf, sourceUrl, type SourceId } from './sources.ts';
import type { Care, Fact, Pets } from './types.ts';

interface NcState {
  page: string;
  light: string;
  zone: string;
  upkeep: string;
  says: string;
  sun?: string;
  lowLight: boolean;
  watch: string[];
  pets?: string;
  min?: number;
  likes?: number;
}
interface Evidence {
  nc?: NcState;
  ga?: { light: string; water: string; humidity: string };
  ne?: string;
  pets?: Record<string, string>;
}
const guideEvidence = evidence.guides as unknown as Record<string, Evidence>;
const genusEvidence = evidence.genera as unknown as Record<string, Evidence>;

/** Georgia writes "2-3" for both. */
const codes = (value: string) => value.split(' ').flatMap((part) => (part.length === 3 ? [part[0], String(Number(part[0]) + 1), part[2]] : [part]));
const celsius = (fahrenheit: number) => Math.round(((fahrenheit - 32) * 5) / 9);
/** The coldest winter of a US hardiness zone, in °F. */
const zoneLow = (zone: string) => -60 + 10 * (parseInt(zone) - 1) + (zone.endsWith('b') ? 5 : 0);

const LIGHT: Record<string, Record<string, Band[]>> = {
  nc: { F: ['bright', 'direct'], P: ['medium', 'bright'], D: ['medium', 'bright'], S: ['low', 'medium'] },
  ga: { 1: ['bright', 'direct'], 2: ['medium', 'bright'], 3: ['low', 'medium'], 4: ['low'] },
  ne: { low: ['low', 'medium'], medium: ['medium', 'bright'], high: ['bright', 'direct'] },
};
const WATER: Record<string, string[]> = { 1: ['wet', 'moist'], 2: ['surface', 'third'], 3: ['third', 'dry'] };
const HUMIDITY: Record<string, string> = { 1: 'high', 2: 'normal', 3: 'dry' };

/** Everything a source could be cited for but does not back. An empty list means the care is sound. */
function problems(care: Care, { nc, ga, ne }: Evidence): string[] {
  const found: string[] = [];
  const cites = (fact: Fact, id: SourceId) => !!care.from[fact]?.split(' ').includes(id);
  const need = (ok: unknown, what: string) => ok || found.push(what);
  const [from, to] = care.light.map((band) => BANDS.indexOf(band));
  const [lowest, highest] = care.copes.map((band) => BANDS.indexOf(band));

  // Light: best has to overlap what each cited source says, and lie inside what the plant copes with.
  const best = BANDS.slice(from, to + 1);
  const overlaps = (bands: Band[]) => !bands.length || bands.some((band) => best.includes(band));
  need(from <= to && lowest <= from && highest >= to, 'light: best is not inside copes');
  if (cites('light', 'nc')) need(overlaps([...nc!.light].flatMap((code) => LIGHT.nc[code])), `light: NC State says ${nc!.light}`);
  if (cites('light', 'ga')) need(overlaps(codes(ga!.light).flatMap((code) => LIGHT.ga[code])), `light: Georgia says ${ga!.light}`);
  if (cites('light', 'ne')) need(overlaps(LIGHT.ne[ne!]), `light: Nebraska says ${ne}`);
  if (care.copes[0] === 'low')
    need(nc?.light.includes('S') || nc?.lowLight || ne === 'low' || (ga && codes(ga.light).some((code) => code > '2')), 'light: nobody says it copes with low light');
  if (care.copes[1] === 'direct')
    need(nc?.light.includes('F') || nc?.sun || (ga && codes(ga.light).includes('1')), 'light: nobody says it copes with direct sun');

  // Water and humidity: NC State has to mention them, Georgia's code has to fit.
  for (const fact of ['water', 'humidity', 'feed', 'soil'] as const) if (cites(fact, 'nc')) need(nc!.says.includes(fact), `${fact}: not in NC State's text`);
  if (cites('water', 'ga')) need(codes(ga!.water).some((code) => WATER[code].includes(care.water)), `water: Georgia says ${ga!.water}`);
  if (cites('humidity', 'ga')) need(codes(ga!.humidity).some((code) => HUMIDITY[code] === care.humidity), `humidity: Georgia says ${ga!.humidity}`);
  if (cites('humidity', 'md')) need(care.humidity === 'dry', 'humidity: Maryland only exempts cacti and succulents');

  // Lowest temperature: never colder than a source allows.
  if (cites('lowest', 'md')) need(care.lowest === 16, 'lowest: Maryland says 60 °F');
  else if (cites('lowest', 'ga')) need(care.lowest === 10, 'lowest: Georgia says 50 °F');
  else if (cites('lowest', 'ps')) need(care.lowest * 1.8 + 32 >= zoneLow(nc!.zone) + 20, `lowest: a pot needs two zones more than ${nc!.zone}`);
  else if (nc?.min !== undefined) need(care.lowest >= celsius(nc.min), `lowest: NC State says ${nc.min} °F`);
  else if (nc?.likes !== undefined && care.lowest !== 5) need(care.lowest === celsius(nc.likes), `lowest: NC State says from ${nc.likes} °F`);
  else need(care.lowest === 5, 'lowest: no source for this number'); // tender to frost, with our own margin
  return found;
}

/** What the lists say together. One "toxic" is enough; if another calls it safe, we say they disagree. */
function verdict({ nc, pets }: Evidence): Pets {
  const said = [...Object.values(pets ?? {}), nc?.pets];
  if (said.includes('spiny')) return 'spiny';
  if (said.includes('toxic')) return said.includes('safe') ? 'disputed' : 'toxic';
  return said.includes('safe') ? 'safe' : 'unknown';
}

const everyFact: Fact[] = ['light', 'water', 'humidity', 'lowest', 'feed', 'soil'];
function unsourced(care: Care): string[] {
  const known = (ids?: string) => !!ids && ids.split(' ').every((id) => id in SOURCES);
  const needed = [...everyFact.filter((fact) => care[fact as keyof Care] !== undefined), ...(care.pets === 'unknown' ? [] : ['pets' as const])];
  const extra = (Object.keys(care.from) as Fact[]).filter((fact) => everyFact.includes(fact) && care[fact as keyof Care] === undefined);
  return [...needed.filter((fact) => !known(care.from[fact])), ...extra];
}

describe('the 150 guides', () => {
  test('there are 150, each with its own id, name and photo', () => {
    expect(GUIDES).toHaveLength(150);
    for (const key of ['id', 'name', 'common', 'about'] as const) expect(new Set(GUIDES.map((guide) => guide[key])).size, key).toBe(150);
    for (const { id, name, common, also } of GUIDES) expect(also.filter((other, at) => [name, common, ...also.slice(0, at)].includes(other)), `${id} repeats a name`).toEqual([]);
    expect(Object.keys(photos).toSorted()).toEqual(GUIDES.map((guide) => guide.id).toSorted());
    const files = Object.keys(import.meta.glob('/public/plants/*.webp'));
    expect(files.toSorted()).toEqual(GUIDES.flatMap(({ id }) => [photoOf(id), smallPhotoOf(id)].map((path) => `/public${path}`)).toSorted());
    expect(Object.keys(guideEvidence).toSorted()).toEqual(GUIDES.map((guide) => guide.id).toSorted());
  });

  test.each(GUIDES.map((guide) => [guide.id, guide] as const))('%s', (id, guide) => {
    const proof = guideEvidence[id];
    expect(unsourced(guide), 'facts without a source').toEqual([]);
    expect(problems(guide, proof)).toEqual([]);
    expect(guide.page ?? id).toBe(proof.nc!.page);

    expect(guide.pets).toBe(verdict(proof));
    expect(guide.petsNote !== undefined, 'says who disagrees').toBe(guide.pets === 'disputed');
    for (const source of guide.from.pets?.split(' ') ?? []) {
      const said = source === 'nc' ? proof.nc!.pets : proof.pets?.[source];
      expect(guide.pets === 'disputed' ? ['safe', 'toxic'] : [guide.pets], `${source} on pets`).toContain(said);
    }

    expect(proof.nc!.watch).toEqual(expect.arrayContaining(guide.watch));
    expect(guide.from.watch).toBe(guide.watch.length ? 'nc' : undefined);

    // NC State rates this one high-maintenance because it escapes into the wild, not because it is hard to grow.
    if (id !== 'tradescantia-fluminensis' && proof.nc!.upkeep) {
      const theirs = ['Low', 'Medium', 'High'].indexOf(proof.nc!.upkeep);
      expect(Math.abs(['easy', 'some', 'fussy'].indexOf(guide.effort) - theirs), `upkeep is ${proof.nc!.upkeep}`).toBeLessThan(2);
    }
    expect(guide.about.length, 'length of the text').toBeLessThan(160);
    expect(guide.about, 'whole sentences').toMatch(/^[A-Z].*\.$/);
  });

  test('photos may be used, and say whose they are', () => {
    for (const [id, photo] of Object.entries(photos)) {
      expect(photo.licence, id).toMatch(/^(CC0|Public domain|CC BY(-SA)? [2-4]\.[05])$/);
      expect(licenceUrl(photo.licence) !== undefined, id).toBe(photo.licence !== 'Public domain');
      expect(photo.by, id).toMatch(/\S/);
      expect(photo.page, id).toMatch(/^https:\/\/(commons\.wikimedia\.org|www\.inaturalist\.org)\//);
    }
  });
});

describe('the genera', () => {
  test.each(Object.keys(GENERA))('%s', (genus) => {
    const own = GENERA[genus];
    const { care, like } = careOfGenus(genus);
    if ('like' in own) expect(guideOf(own.like), own.like).toBe(like);
    else expect(problems(own, genusEvidence[genus])).toEqual([]);
    expect(unsourced(care), 'facts without a source').toEqual([]);

    // A plant is never called safe because a relative of it is.
    const pets = Object.values(genusEvidence[genus].pets ?? {});
    if (own.pets === 'safe') expect(new Set(pets)).toEqual(new Set(['safe']));
    if (pets.includes('toxic')) expect(['toxic', 'disputed']).toContain(own.pets);
    if (!pets.length) expect(own.pets).toBe('unknown');
    for (const guide of relatives(genus)) if (guide.pets === 'toxic') expect(['toxic', 'disputed'], guide.id).toContain(own.pets);
  });

  test('every guide belongs to one', () => {
    for (const guide of GUIDES) expect(GENERA, guide.id).toHaveProperty(guide.name.split(' ')[0]);
  });
});

test('sources are listed with the facts they back, and NC State links to the plant itself', () => {
  expect(sourcesOf({ light: 'nc ga', water: 'nc', pets: 'tn' })).toEqual([
    ['nc', ['light', 'water']],
    ['ga', ['light']],
    ['tn', ['pets']],
  ]);
  expect(sourceUrl('nc', 'monstera-deliciosa')).toBe('https://plants.ces.ncsu.edu/plants/monstera-deliciosa/');
  expect(sourceUrl('ga', 'monstera-deliciosa')).toBe(SOURCES.ga[2]);
});
