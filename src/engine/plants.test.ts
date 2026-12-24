import { describe, expect, test } from 'vitest';
import {
  addDays, bySpot, changePlant, coverOf, dayOf, daysBetween, EMPTY, freeName, inOrder, isNameOf, newestFirst, newId, spotCalled, takenOn, tidy, withCheck,
  withoutCheck, withoutPlant, withoutReading, withoutSpot, withPlant, withReading, withSpot, withStatus, type Garden, type Plant,
} from './plants.ts';

const plant = (name: string, more: Partial<Plant> = {}): Plant => ({ id: name, name, status: 'home', photos: [], ...more });
const TODAY = '2026-12-22';
const names = (plants: Plant[]) => plants.map((one) => one.name);

describe('lists', () => {
  const kitchen = { id: 'k', name: 'Kitchen', outdoors: false };
  const balcony = { id: 'b', name: 'Balcony', outdoors: true };

  test('plants at home by spot, from A to Z, with empty spots and those without a spot', () => {
    const plants = [plant('Zebra', { spot: 'k' }), plant('Aloe 10', { spot: 'k' }), plant('Aloe 2', { spot: 'k' }), plant('Fern'), plant('Wish', { status: 'wishlist' })];
    const groups = bySpot({ plants, spots: [kitchen, balcony] });
    expect(groups.map(({ spot, plants }) => [spot?.name, names(plants)])).toEqual([
      ['Balcony', []],
      ['Kitchen', ['Aloe 2', 'Aloe 10', 'Zebra']],
      [undefined, ['Fern']],
    ]);
  });
  test('a plant whose spot is gone is still listed', () => {
    expect(bySpot({ plants: [plant('Fern', { spot: 'gone' })], spots: [] })).toEqual([{ plants: [plant('Fern', { spot: 'gone' })] }]);
  });
  test('past plants come newest first', () => {
    const past = (name: string, on: string) => plant(name, { status: 'past', end: { why: 'died', on } });
    expect(names(withStatus([past('Old', '2025-01-02'), past('New', '2026-12-01'), plant('Here')], 'past'))).toEqual(['New', 'Old']);
  });
});

describe('names', () => {
  test('a second plant of the same kind gets a number', () => {
    expect(freeName('Monstera', [])).toBe('Monstera');
    expect(freeName('Monstera', [plant('monstera ')])).toBe('Monstera 2');
    expect(freeName('Monstera', [plant('Monstera'), plant('Monstera 2')])).toBe('Monstera 3');
    expect(freeName('Monstera', [plant('Monstera', { status: 'past' })])).toBe('Monstera');
  });
  test('a name that only says the kind may change with it, your own may not', () => {
    for (const name of ['Monstera', 'Monstera 2', 'Monstera 14']) expect(isNameOf(name, 'Monstera'), name).toBe(true);
    for (const name of ['Monstera Bob', 'My Monstera', 'Monsteras', 'Bob', '']) expect(isNameOf(name, 'Monstera'), name).toBe(false);
  });
  test('ids are different every time', () => {
    const ids = Array.from({ length: 500 }, newId);
    expect(new Set(ids).size).toBe(500);
    expect(ids[0]).toMatch(/^[0-9a-f]{16}$/);
  });
});

describe('changing the garden', () => {
  const kitchen = { id: 'k', name: 'Kitchen', outdoors: false };
  const full: Garden = { plants: [plant('Fern', { spot: 'k' }), plant('Aloe')], spots: [kitchen, { id: 'b', name: 'Balcony', outdoors: true }] };

  test('adds and replaces plants and spots, in place', () => {
    expect(names(withPlant(full, plant('New'), TODAY).plants)).toEqual(['Fern', 'Aloe', 'New']);
    expect(names(withPlant(full, { ...plant('Fern'), name: 'Boston fern' }, TODAY).plants)).toEqual(['Boston fern', 'Aloe']);
    expect(withSpot(EMPTY, kitchen).spots).toEqual([kitchen]);
    expect(withSpot(full, { ...kitchen, name: 'Kitchen sink' }).spots.map((spot) => spot.name)).toEqual(['Kitchen sink', 'Balcony']);
    expect(names(changePlant(full, 'Aloe', (aloe) => ({ ...aloe, name: 'Aloe vera' })).plants)).toEqual(['Fern', 'Aloe vera']);
  });
  test('a form that was opened before a photo arrived does not take it away', () => {
    const photos = [{ id: 'p', on: '2026-12-22' }];
    const now = changePlant(full, 'Fern', (fern) => ({ ...fern, photos, cover: 'p' }));
    const [fern] = withPlant(now, plant('Fern', { name: 'Boston fern', photos: [] }), TODAY).plants;
    expect(fern).toMatchObject({ name: 'Boston fern', photos, cover: 'p' });
    expect(withPlant(full, plant('New', { photos }), TODAY).plants.at(-1)!.photos).toBe(photos);
  });
  test('checks are added, changed and deleted, and a form that was open meanwhile keeps them', () => {
    const [dry, moist] = [{ id: 'd', on: '2026-12-10', found: 'dry' }, { id: 'm', on: '2026-12-09', found: 'moist' }] as const;
    const two = withCheck(withCheck(full, 'Fern', dry), 'Fern', moist);
    expect(two.plants.map((one) => one.checks)).toEqual([[dry, moist], undefined]);
    expect(inOrder(two.plants[0].checks)).toEqual([moist, dry]);
    expect(withCheck(two, 'Fern', { ...dry, found: 'parched' }).plants[0].checks).toEqual([{ ...dry, found: 'parched' }, moist]);
    expect(withoutCheck(two, 'Fern', 'd').plants[0].checks).toEqual([moist]);
    expect(withPlant(two, plant('Fern', { name: 'Boston fern' }), TODAY).plants[0].checks).toEqual([dry, moist]);
  });
  test('deleting a plant leaves the others, deleting a spot keeps its plants', () => {
    expect(names(withoutPlant(full, 'Fern').plants)).toEqual(['Aloe']);
    const left = withoutSpot(full, 'k');
    expect(left.spots.map((spot) => spot.name)).toEqual(['Balcony']);
    expect(left.plants).toEqual([plant('Fern'), plant('Aloe')]);
    expect(withoutSpot(full, 'b').plants[0].spot).toBe('k');
  });
  test('finds a spot by its name, however it is typed', () => {
    expect(spotCalled(' kitchen ', full.spots)).toBe(kitchen);
    expect(spotCalled('Kitchen window', full.spots)).toBeUndefined();
  });
  test('never changes the garden it was given, because that is what the last save holds', () => {
    const before = JSON.stringify(full);
    withPlant(full, plant('Fern', { name: 'x' }), TODAY);
    withoutPlant(full, 'Fern');
    withSpot(full, kitchen);
    withoutSpot(full, 'k');
    bySpot(full);
    withStatus(full.plants, 'past');
    expect(JSON.stringify(full)).toBe(before);
  });
});

describe('photos', () => {
  const photos = [{ id: 'a', on: '2026-05-01' }, { id: 'b', on: '2026-12-01' }, { id: 'c', on: '2026-05-01' }];
  test('newest first, and the newest is the main one until you choose another', () => {
    expect(newestFirst(photos).map((photo) => photo.id)).toEqual(['b', 'c', 'a']);
    expect(coverOf(plant('Fern', { photos }))?.id).toBe('b');
    expect(coverOf(plant('Fern', { photos, cover: 'a' }))?.id).toBe('a');
    expect(coverOf(plant('Fern', { photos, cover: 'deleted' }))?.id).toBe('b');
    expect(coverOf(plant('Fern'))).toBeUndefined();
  });
  test('reads the day from the camera’s notes, the earliest when there are more', () => {
    const bytes = (words: string) => Uint8Array.from(words, (letter) => letter.charCodeAt(0));
    expect(takenOn(bytes('\xff\xd8Exif\0\0MM\x002026:12:20 08:00:00\0Apple\x002025:05:14 09:30:11\0'))).toBe('2025-05-14');
    expect(takenOn(bytes('the byte before it may look like a letter: H2025:05:14 09:30:11'))).toBe('2025-05-14');
    expect(takenOn(bytes('\xff\xd8 no notes, only 2026:13:40 99:00:00 and 2026-05-14'))).toBeUndefined();
    expect(takenOn(new Uint8Array())).toBeUndefined();
  });
});

describe('tidying before a save', () => {
  test('only keeps what fits the status and what is filled in', () => {
    const full = plant(' Fern ', { id: 'Fern', spot: 'k', potSize: 'small', material: 'plastic', notes: ' \n', price: undefined, cuttings: 0, end: { why: 'sold', on: '2026-01-01' } });
    expect(tidy(full, '2026-12-22')).toEqual({ id: 'Fern', name: 'Fern', status: 'home', photos: [], spot: 'k', potSize: 'small', material: 'plastic', cuttings: 0 });
    expect(tidy({ ...full, status: 'wishlist' }, '2026-12-22')).toEqual({ id: 'Fern', name: 'Fern', status: 'wishlist', photos: [], cuttings: 0 });
    expect(tidy({ ...full, status: 'past' }, '2026-12-22').end).toEqual({ why: 'sold', on: '2026-01-01' });
    expect(tidy(plant('Fern', { status: 'past' }), '2026-12-22').end).toEqual({ why: 'other', on: '2026-12-22' });
  });
});

test('counts days over months, years and summer time', () => {
  expect(daysBetween('2026-12-22', '2027-01-01')).toBe(10);
  expect(daysBetween('2026-03-28', '2026-03-30')).toBe(2);
  expect([addDays('2026-12-30', 3), addDays('2028-02-28', 1), addDays('2026-10-26', -2)]).toEqual(['2027-01-02', '2028-02-29', '2026-10-24']);
});

test('a day is the day on the phone, not in Greenwich', () => {
  expect(dayOf(new Date(2026, 0, 5, 0, 30))).toBe('2026-01-05');
  expect(dayOf(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31');
});

describe('light and moves', () => {
  const spot = { id: 'k', name: 'Kitchen', outdoors: false };
  const reading = (id: string) => ({ id, at: '2026-12-22T11:40:00.000Z', lux: 2_400 });

  test('a spot keeps its readings when it is renamed, and one can be deleted', () => {
    const measured = withReading(withReading({ plants: [], spots: [spot] }, 'k', reading('a')), 'k', reading('b'));
    const [renamed] = withSpot(measured, { ...spot, name: 'Sink' }).spots;
    expect(renamed).toEqual({ ...spot, name: 'Sink', readings: [reading('a'), reading('b')] });
    expect(withoutReading(measured, 'k', 'a').spots[0].readings).toEqual([reading('b')]);
  });
  test('another spot or pot is a move, filling one in is not', () => {
    const garden = { spots: [], plants: [plant('Fern', { spot: 'k', potSize: 'small' })] };
    const moved = (more: Partial<Plant>) => withPlant(garden, plant('Fern', { spot: 'k', potSize: 'small', ...more }), TODAY).plants[0].movedOn;
    expect([moved({}), moved({ notes: 'x' }), moved({ material: 'glazed' }), moved({ spot: undefined })]).toEqual([undefined, undefined, undefined, undefined]);
    expect([moved({ spot: 'b' }), moved({ potSize: 'large' })]).toEqual([TODAY, TODAY]);
    const later = { spots: [], plants: [plant('Fern', { spot: 'k', movedOn: '2026-10-01' })] };
    expect(withPlant(later, plant('Fern', { spot: 'k' }), TODAY).plants[0].movedOn).toBe('2026-10-01');
  });
});

describe('starting again', () => {
  const past: Plant = { id: 'p', name: 'Fern', status: 'past', photos: [], gotOn: '2024-03-02', end: { why: 'given', on: '2026-10-01' }, checks: [{ id: 'c', on: '2024-04-01', found: 'dry' }] };
  const back = (end: Plant['end']) => withPlant({ plants: [{ ...past, end }], spots: [] }, { ...past, status: 'home', gotOn: '2026-12-22' }, '2026-12-22').plants[0];
  test('a plant that comes back does, unless you only corrected a mistake of today', () => {
    expect(back(past.end)).toMatchObject({ status: 'home', movedOn: '2026-12-22' });
    expect(back({ why: 'given', on: '2026-12-22' })).not.toHaveProperty('movedOn');
  });
  test('so do plants whose spot turns out to be outdoors', () => {
    const spots = [{ id: 's', name: 'Balcony', outdoors: false }];
    const outside = withSpot({ plants: [], spots }, { ...spots[0], outdoors: true }, '2026-12-22');
    expect(outside.spots).toEqual([{ ...spots[0], outdoors: true, since: '2026-12-22' }]);
    expect(withSpot(outside, { ...spots[0], outdoors: true, name: 'Terrace' }, '2026-12-30').spots[0]).toMatchObject({ name: 'Terrace', since: '2026-12-22' });
    expect(withSpot({ plants: [], spots }, { ...spots[0], name: 'Hall' }, '2026-12-22').spots[0]).not.toHaveProperty('since');
  });
});
