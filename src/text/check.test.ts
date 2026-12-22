import { expect, test } from 'vitest';
import { POT_SIZES, type Plant } from '../engine/plants.ts';
import { text } from './en.ts';

const TODAY = '2026-12-22';
const plant = (more: Partial<Plant> = {}): Plant => ({ id: 'a', name: 'Fern', status: 'home', photos: [], ...more });

test('days are named the way people say them', () => {
  expect(['2026-12-01', TODAY, '2026-12-23', '2026-12-28', '2026-12-29'].map((on) => text.check.day(on, TODAY))).toEqual(['Today', 'Today', 'Tomorrow', 'Monday', '29 December']);
  expect(text.check.noted('dry', '2027-01-02', TODAY)).toBe('Watered. Next check on 2 January.');
  expect(text.check.since(undefined, '2026-12-21', TODAY)).toBe('Watered yesterday');
  expect(text.check.since({ id: 's', name: 'Hall', outdoors: false }, '2026-12-12', TODAY)).toBe('Hall, watered 10 days ago');
});

test('asks what fits the plant and its pot', () => {
  expect(POT_SIZES.map((potSize) => text.check.ask('third', plant({ potSize })))).toEqual([
    'Push a finger 3 cm in. Is it dry?',
    'Push a finger 5 cm in. Is it dry?',
    'Push a stick 7 cm in. Is it dry?',
    'Push a stick 10 cm in. Is it dry?',
  ]);
  expect(text.check.ask('surface', plant({ material: 'selfWatering' }))).toBe('Look at its water tank. Is it empty?');
  expect(text.check.ask('soak', plant({ material: 'selfWatering' }))).toBe('Look at its leaves. Are they starting to curl in?');
});

test('a reminder names a few plants, and no name can break it', () => {
  expect(text.reminder.names(['Fern'])).toBe('Fern');
  expect(text.reminder.names(['Fern', 'Aloe', 'Ivy'])).toBe('Fern, Aloe and Ivy');
  expect(text.reminder.names(['Fern', 'Aloe', 'Ivy', 'Palm', 'Fig'])).toBe('Fern, Aloe, Ivy and 2 more');
  expect(text.reminder.names(['100%@'])).not.toContain('%');
});
