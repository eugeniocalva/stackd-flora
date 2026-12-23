import { describe, expect, test } from 'vitest';
import { addDays } from './plants.ts';
import { coldLimit, dangers, daysOf, planWarnings, type DayWeather, type Hour } from './weather.ts';

const TODAY = '2026-12-22';
const NOW = new Date(2026, 11, 22, 12);
/** Hours from midnight on a day of December, all the same but for the ones given as "day hour". */
const hours = (from: number, days: number, change: (day: number, hour: number) => Partial<Hour> = () => ({})): Hour[] =>
  Array.from({ length: days * 24 }, (_, i) => {
    const start = new Date(2026, 11, from, i);
    return { at: start.getTime(), temperature: 8, rain: 0, ...change(start.getDate(), start.getHours()) };
  });

describe('days from hours', () => {
  test('a cold morning belongs to the night before', () => {
    const days = daysOf(hours(22, 3, (day, hour) => (day === 23 && hour === 6 ? { temperature: -3 } : {})), NOW);
    expect(days.map(({ on, night }) => [on.slice(8), night])).toEqual([['22', -3], ['23', 8], ['24', undefined]]);
  });
  test('the warmest hour, and rain that fell apart from rain to come', () => {
    const [today] = daysOf(hours(22, 1, (_, hour) => ({ temperature: hour === 14 ? 13 : 8, rain: hour === 9 || hour === 11 || hour === 12 || hour === 20 ? 2 : 0 })), NOW);
    expect(today).toEqual({ on: TODAY, high: 13, rain: 4, coming: 4 });
  });
  test('snow does not water a pot', () => {
    expect(daysOf(hours(21, 1, () => ({ temperature: -1, rain: 1 })), NOW)[0].rain).toBe(0);
  });
  test('a day of 23 hours is still one day', () => {
    const spring = Array.from({ length: 71 }, (_, i) => ({ at: new Date(2026, 2, 28).getTime() + i * 3_600_000, temperature: 10, rain: 0 }));
    expect(daysOf(spring, NOW).map(({ on }) => on)).toEqual(['2026-03-28', '2026-03-29', '2026-03-30']);
  });
});

/** Nights and highs from today on, or from `first` days earlier. */
const forecast = (nights: number[], highs: number[] = [], first = 0): DayWeather[] =>
  nights.map((night, i) => ({ on: addDays(TODAY, i - first), night, high: highs[i] ?? 10, rain: 0, coming: 0 }));
const [monstera, olive] = [{ id: 'm', name: 'Monstera', limit: coldLimit(10) }, { id: 'o', name: 'Olive', limit: coldLimit(-5) }];

test('warns two degrees early, and not again for cold you allowed', () => {
  expect([coldLimit(10), coldLimit(16), coldLimit(undefined), coldLimit(10, 4), coldLimit(-5, 4)]).toEqual([12, 12, 2, 4, -3]);
});

test('says what is wrong now: the coldest of two nights, and heat', () => {
  const now = (days: DayWeather[]) => dangers(days, [monstera, olive], TODAY).map(({ kind, on, degrees, plants }) => [kind, on.slice(8), degrees, plants.map(({ id }) => id).join('')]);
  expect(now(forecast([13, 14, 2]))).toEqual([]);
  expect(now(forecast([11, 9]))).toEqual([['cold', '23', 9, 'm']]);
  expect(now(forecast([-4, 9]))).toEqual([['cold', '22', -4, 'mo']]);
  expect(now(forecast([20, 21], [34, 36]))).toEqual([['heat', '23', 36, 'mo']]);
  expect(dangers(forecast([-9], [40]), [], TODAY)).toEqual([]);
});

describe('warnings', () => {
  const plan = (days: DayWeather[], now = NOW) => planWarnings(days, [monstera, olive], now).map(({ kind, at, plants }) => `${kind} ${at.getDate()} ${at.getHours()}h ${plants.map(({ id }) => id).join('')}`);
  test('one per cold spell, and another when more plants are in danger or it freezes', () => {
    expect(plan(forecast([14, 11, 9, 8, 14, 9]))).toEqual(['cold 23 18h m', 'cold 27 18h m']);
    expect(plan(forecast([14, 5, -1, -2, -6, -7]))).toEqual(['cold 23 18h m', 'cold 24 18h m', 'cold 26 18h mo']);
  });
  test('none for a spell that began before today, and none from the past', () => {
    expect(plan(forecast([9, 9, 9], [], 1))).toEqual([]);
    expect(plan(forecast([9, 9]), new Date(2026, 11, 22, 18))).toEqual([]);
  });
  test('heat: the evening before the first hot day', () => {
    expect(plan(forecast([20, 20, 20, 20], [30, 33, 35, 38]))).toEqual(['heat 23 18h mo']);
  });
});
