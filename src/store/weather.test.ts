import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { Garden, Plant } from '../engine/plants.ts';
import { pretend } from '../native/weatherSimulator.ts';
import { lookOf, weathered } from './checks.ts';
import { coldestNight, dangersNow } from './dangers.ts';
import { livingIn } from './light.ts';
import * as store from './weather.ts';

const kept = new Map<string, string>();
vi.mock('@capacitor/preferences', () => ({
  Preferences: { get: async ({ key }: { key: string }) => ({ value: kept.get(key) ?? null }), set: async ({ key, value }: { key: string; value: string }) => void kept.set(key, value) },
}));
const MILAN = { name: 'Milan', latitude: 45.46, longitude: 9.19 };
const TODAY = '2026-07-10';
const plant = (name: string, more: Partial<Plant> = {}): Plant => ({ id: name, name, status: 'home', photos: [], spot: 'out', potSize: 'medium', material: 'plastic', ...more });
const garden = (more: Partial<Plant> = {}, rain = true): Garden => ({
  spots: [{ id: 'out', name: 'Balcony', outdoors: true, rain }, { id: 'in', name: 'Kitchen', outdoors: false }],
  plants: [plant('Monstera', { guide: 'monstera-deliciosa', ...more }), plant('Olive', { species: 'Olea europaea' }), plant('Inside', { spot: 'in' }), plant('Wish', { status: 'wishlist' })],
});

beforeEach(async () => {
  vi.useFakeTimers({ now: new Date(2026, 6, 10, 12), toFake: ['Date'] });
  Object.assign(pretend, { sky: 'mild', fault: 'none' });
  await store.setPlace(undefined);
});

async function inMilan() {
  await store.setPlace(MILAN);
  await store.refreshWeather(true);
}

test('keeps the place, and an old forecast when no new one comes', async () => {
  await inMilan();
  const { got } = store.weatherNow()!;
  expect(got!.days.map(({ on }) => on)).toEqual(expect.arrayContaining(['2026-06-10', TODAY, '2026-07-19']));
  expect(JSON.parse(kept.get('weather')!).place).toEqual(MILAN);
  Object.assign(pretend, { fault: 'offline' });
  await store.refreshWeather(true);
  expect(store.weatherNow()).toMatchObject({ fault: 'offline', got, loading: false });
});

test('asks again only after three hours', async () => {
  await inMilan();
  const at = () => store.weatherNow()!.got!.at;
  const first = at();
  vi.setSystemTime(new Date(2026, 6, 10, 14, 59));
  await store.refreshWeather();
  expect(at()).toBe(first);
  vi.setSystemTime(new Date(2026, 6, 10, 15));
  await store.refreshWeather();
  expect(at()).not.toBe(first);
});

test('a forecast that has run out says nothing', async () => {
  await inMilan();
  expect(store.daysNow('2026-07-20')).not.toEqual([]);
  expect(store.daysNow('2026-07-25')).toEqual([]);
  expect(store.forecastAge('2026-07-13')).toBe(3);
});

describe('your plants', () => {
  test('cold only counts for plants at home that stand outside', async () => {
    Object.assign(pretend, { sky: 'frost' });
    await inMilan();
    const cold = (one: Garden) => dangersNow(one, new Date()).map(({ kind, on, degrees, plants }) => [kind, on, degrees, plants.map(({ name }) => name)]);
    expect(cold(garden())).toEqual([['cold', TODAY, -3, ['Monstera', 'Olive']]]); // the coldest hour is tomorrow at five
    expect(cold(garden({ coldOk: -3 }))).toEqual([['cold', TODAY, -3, ['Olive']]]);
    expect(cold(garden({ spot: 'in' }))).toEqual([['cold', TODAY, -3, ['Olive']]]);
  });
  test('rain puts off the check only where it reaches the pot, and marks the check', async () => {
    Object.assign(pretend, { sky: 'rain' });
    await inMilan();
    const checks = [{ id: 'a', on: '2026-07-03', found: 'dry' as const }];
    const steps = (one: Garden) => lookOf(one.plants[0], one, TODAY).wait.steps.map(({ why }) => why);
    expect(steps(garden({ checks }))).toContain('rain');
    expect(steps(garden({ checks }, false))).not.toContain('rain');
    expect(steps(garden({ checks, spot: 'in' }))).not.toContain('rain');
    const now = { id: 'b', on: TODAY, found: 'moist' as const };
    expect(weathered(now, 'Monstera', garden({ checks }))).toEqual({ ...now, weathered: true });
    expect(weathered(now, 'Monstera', garden({ checks }, false))).toEqual(now);
    expect(weathered({ ...now, on: '2026-07-05' }, 'Monstera', garden({ checks }))).not.toHaveProperty('weathered'); // before the rain
    // The mark goes when the check moves to a day without rain, and stays when only the answer changes.
    const marked = { ...now, weathered: true as const };
    const there = garden({ checks: [...checks, marked] });
    expect(weathered({ ...marked, on: '2026-07-05' }, 'Monstera', there)).not.toHaveProperty('weathered');
    expect(weathered({ ...marked, found: 'dry' }, 'Monstera', garden({ checks: [marked] }, false))).toEqual({ ...marked, found: 'dry' });
  });
  test('what happened before it came back to you does not count', () => {
    const checks = [{ id: 'a', on: '2026-07-01', found: 'dry' as const }];
    const look = (more: object) => lookOf(garden({ checks, ...more }).plants[0], garden({ checks, ...more }), TODAY);
    expect(look({ gotOn: '2026-07-01' }).watered).toBe('2026-07-01');
    expect(look({ gotOn: TODAY })).toMatchObject({ on: TODAY, watered: undefined });
  });
  test('says which plants are too cold to live there now', async () => {
    Object.assign(pretend, { sky: 'frost' });
    await inMilan();
    const one = garden();
    expect(coldestNight(TODAY)).toBe(-3);
    expect(livingIn(one, one.spots[0], 'medium', coldestNight(TODAY)).map(({ plant, fit }) => [plant.name, fit])).toEqual([['Monstera', 'cold'], ['Olive', 'dark']]);
  });
});
