import { beforeEach, expect, test, vi } from 'vitest';
import type { Garden, Plant } from '../engine/plants.ts';
import { suspects } from '../engine/symptoms.ts';
import { pretend } from '../native/weatherSimulator.ts';
import { dueDays } from './checks.ts';
import { knownOf, visitedOn, visitsOn } from './health.ts';
import * as weather from './weather.ts';

const kept = new Map<string, string>();
vi.mock('@capacitor/preferences', () => ({
  Preferences: { get: async ({ key }: { key: string }) => ({ value: kept.get(key) ?? null }), set: async ({ key, value }: { key: string; value: string }) => void kept.set(key, value) },
}));
const TODAY = '2026-12-22';
const NOW = new Date(2026, 11, 22, 12);
const plant = (name: string, more: Partial<Plant> = {}): Plant => ({ id: name, name, status: 'home', photos: [], spot: 'in', ...more });
const garden = (lux: number, ...plants: Plant[]): Garden => ({
  spots: [
    { id: 'in', name: 'Hall', outdoors: false, readings: [{ id: 'r', at: '2026-12-20T11:00:00.000Z', lux }] },
    { id: 'out', name: 'Balcony', outdoors: true },
  ] as Garden['spots'],
  plants,
});
const monstera = (more: Partial<Plant> = {}) => plant('Monstera', { guide: 'monstera-deliciosa', species: 'Monstera deliciosa', ...more });

beforeEach(async () => {
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
  Object.assign(pretend, { sky: 'mild', fault: 'none' });
  await weather.setPlace(undefined);
});

test('knows the light, the move, the heating and the overdue check of a plant', async () => {
  await weather.setPlace({ name: 'Milan', latitude: 45.46, longitude: 9.19 });
  const mine = monstera({ movedOn: '2026-12-01', checks: [{ id: 'c', on: '2026-11-01', found: 'dry' }] });
  const known = knownOf(mine, garden(20, mine), TODAY);
  expect(known).toMatchObject({ fit: 'dark', moved: true, heated: true, late: true, bog: false, coldNight: false });
  expect(known.watch).toEqual(expect.any(Array));
  expect(suspects(['leggy'], 'moist', known)[0]).toMatchObject({ cause: 'dark', clues: ['tooDark'] });
});

test('a plant it knows nothing about has no clues', () => {
  const known = knownOf(plant('Bob', { spot: undefined }), garden(20), TODAY);
  expect([known.fit, known.moved, known.late, known.watch]).toEqual([undefined, false, false, undefined]);
});

test('a cold night outside counts for a week, and only outside', async () => {
  await weather.setPlace({ name: 'Milan', latitude: 45.46, longitude: 9.19 });
  Object.assign(pretend, { sky: 'frost' });
  await weather.refreshWeather(true);
  const days = weather.weatherNow()!.got!.days;
  const cold = days.find(({ night }) => night !== undefined && night < 5)!;
  const after = (n: number) => new Date(new Date(`${cold.on}T12:00:00Z`).getTime() + n * 86_400_000).toISOString().slice(0, 10);
  const last = days.findLast(({ night }) => night !== undefined && night < 12)!.on;
  const knows = (spot: string, on: string) => knownOf(monstera({ spot }), garden(500), on).coldNight;
  expect([knows('out', after(1)), knows('in', after(1)), knows('out', cold.on)]).toEqual([true, false, days.some(({ on, night }) => on < cold.on && night !== undefined && night < 12)]);
  const later = new Date(new Date(`${last}T12:00:00Z`).getTime() + 8 * 86_400_000).toISOString().slice(0, 10);
  expect(knows('out', later)).toBe(false);
});

test('plants in trouble come first, and the reminder takes whichever day is sooner', () => {
  const checks = [{ id: 'c', on: TODAY, found: 'dry' as const }];
  const fresh = plant('New', { gotOn: '2026-12-19', checks });
  const sick = plant('Sick', { checks, rescues: [{ id: 'r', cause: 'mites', on: '2026-12-12' }] });
  const mending = plant('Later', { checks, rescues: [{ id: 'r', cause: 'mites', on: '2026-12-14' }] });
  const gone = plant('Gone', { status: 'past', gotOn: '2026-12-19' });
  const all = garden(500, fresh, mending, sick, gone);
  expect(visitsOn(all, TODAY).map((one) => one.plant.name)).toEqual(['Sick', 'New']);
  const due = Object.fromEntries(dueDays(all, NOW).map(({ name, on }) => [name, on]));
  expect([due.New, due.Sick, due.Later, due.Gone]).toEqual(['2026-12-22', '2026-12-22', '2026-12-24', undefined]);
  expect([visitedOn({ ...fresh, fine: [TODAY] }, TODAY), visitedOn(fresh, TODAY)]).toEqual([true, false]);
});
