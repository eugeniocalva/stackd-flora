import { expect, test } from 'vitest';
import type { Finding, Plant } from './plants.ts';
import { timing } from './trial.ts';

const plant = (...checks: [string, Finding][]): Plant => ({ id: 'a', name: 'A', status: 'home', photos: [], checks: checks.map(([on, found], i) => ({ id: `${i}`, on, found })) });
const many = (count: number, found: Finding) => plant(...Array.from({ length: count }, (): [string, Finding] => ['2026-12-20', found]));

test('counts two weeks, without water that came unseen', () => {
  expect(timing([plant(['2026-12-09', 'dry'], ['2026-12-10', 'dry'], ['2026-12-20', 'moist'], ['2026-12-21', 'parched'], ['2026-12-22', 'unseen'])], '2026-12-23')).toEqual({ dry: 1, parched: 1, of: 3 });
});
test('judges from ten checks on: 7 of 10 is good, bone dry is not', () => {
  const good = (...plants: Plant[]) => timing(plants, '2026-12-23').good;
  expect([good(many(9, 'dry')), good(many(7, 'dry'), many(3, 'moist')), good(many(6, 'dry'), many(4, 'moist')), good(many(6, 'dry'), many(4, 'parched'))]).toEqual([undefined, true, false, false]);
});
