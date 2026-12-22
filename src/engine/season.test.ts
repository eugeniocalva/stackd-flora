import { expect, test } from 'vitest';
import { dayLength, isHeated, latitudeOf } from './season.ts';

test('finds where a time zone is, also under the older names some phones use', () => {
  const zones = ['Europe/Rome', 'Asia/Calcutta', 'Asia/Kolkata', 'Australia/Sydney', 'UTC', 'Rome', ''];
  expect(zones.map(latitudeOf)).toEqual([42, 23, 23, -34, undefined, undefined, undefined]);
});

// Sunrise to sunset as almanacs give it, in hours.
test.each([
  ['Rome, shortest day', 41.9, '2026-12-21', 9.13],
  ['Rome, longest day', 41.9, '2026-06-21', 15.23],
  ['Stockholm, shortest day', 59.3, '2026-12-21', 6.08],
  ['Sydney, in December', -33.9, '2026-12-21', 14.42],
  ['the equator', 0, '2026-03-20', 12.11],
  ['Tromsø, night all day', 69.6, '2026-12-21', 0],
  ['Tromsø, sun all night', 69.6, '2026-06-21', 24],
])('%s', (_, latitude, on, hours) => {
  expect(Math.abs(dayLength(latitude, on) - hours)).toBeLessThan(0.1);
});

test('homes are heated in winter, on either side of the world, and never in the tropics', () => {
  const heated = (latitude: number) => Array.from({ length: 12 }, (_, i) => i + 1).filter((month) => isHeated(latitude, `2026-${String(month).padStart(2, '0')}-15`));
  expect(heated(42)).toEqual([1, 2, 3, 11, 12]);
  expect(heated(-38)).toEqual([5, 6, 7, 8, 9]);
  expect(heated(1)).toEqual([]);
});
