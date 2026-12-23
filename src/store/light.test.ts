import { expect, test } from 'vitest';
import type { Garden, Plant, Spot } from '../engine/plants.ts';
import { ideas, livingIn, readingOn, wouldLive } from './light.ts';
import { lookOf } from './checks.ts';

const plant = (name: string, guide: string | undefined, more: Partial<Plant> = {}): Plant => ({ id: name, name, guide, status: 'home', photos: [], ...more });
const spot: Spot = {
  id: 'k',
  name: 'Kitchen',
  outdoors: false,
  readings: [
    { id: 'summer', at: '2026-07-10T11:00:00.000Z', lux: 7_800 },
    { id: 'winter', at: '2026-12-14T11:00:00.000Z', lux: 700 },
  ],
};
const garden: Garden = {
  spots: [spot],
  plants: [
    plant('Monstera', 'monstera-deliciosa', { spot: 'k' }),
    plant('Bob', undefined, { spot: 'k' }),
    plant('Jade', 'crassula-ovata'),
    plant('Cast iron', 'aspidistra-elatior', { status: 'wishlist' }),
    plant('Gone', 'aspidistra-elatior', { status: 'past' }),
  ],
};

test('a reading counts in its own season', () => {
  const on = (day: string) => readingOn(spot, day, 42)?.id;
  expect(['2026-07-20', '2026-10-05', '2026-12-22', '2027-07-01'].map(on)).toEqual(['summer', 'winter', 'winter', 'summer']);
  expect(readingOn({ ...spot, readings: [spot.readings![0]] }, '2026-12-22', 42)).toBeUndefined();
});

test('says who lives there and who would, the best first', () => {
  expect(livingIn(garden, spot, 'low').map(({ plant, fit }) => [plant.name, fit])).toEqual([['Monstera', 'copes'], ['Bob', undefined]]);
  expect(wouldLive(garden, spot, 'low').map(({ plant, fit }) => [plant.name, fit])).toEqual([['Cast iron', 'good'], ['Jade', 'dark']]);
  expect(wouldLive(garden, undefined, 'low')).toHaveLength(3);
});

test('suggests easy plants you do not have, and only hardy ones outside', () => {
  const some = ideas(garden, 'medium', false);
  expect(some).toHaveLength(4);
  expect(some.every(({ id, effort }) => effort === 'easy' && id !== 'monstera-deliciosa')).toBe(true);
  expect(ideas(garden, 'direct', true).every(({ outdoors }) => outdoors)).toBe(true);
  expect(ideas(garden, 'dark', false)).toEqual([]);
});

test('the light where a plant stands changes its days, unless the reading is from another season', () => {
  const steps = (readings: Spot['readings']) =>
    lookOf({ ...garden.plants[0], checks: [{ id: 'c', on: '2026-12-16', found: 'dry' }] }, { ...garden, spots: [{ ...spot, readings }] }, '2026-12-22', 42).wait.steps.map(({ why }) => why);
  expect(steps(undefined)).not.toContain('light');
  expect(steps([spot.readings![0]])).not.toContain('light');
  expect(steps(spot.readings)).toContain('light');
});
