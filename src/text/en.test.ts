import { expect, test } from 'vitest';
import type { Care } from '../library/types.ts';
import { text } from './en.ts';

test.each<[Care['light'], Care['copes'], string]>([
  [['medium', 'bright'], ['low', 'bright'], 'Medium to bright light is best. It also copes with low light.'],
  [['medium', 'medium'], ['low', 'direct'], 'Medium light is best. It also copes with low light and bright light to direct sun.'],
  [['medium', 'medium'], ['low', 'bright'], 'Medium light is best. It also copes with low and bright light.'],
  [['bright', 'direct'], ['bright', 'direct'], 'Bright light to direct sun is best.'],
  [['direct', 'direct'], ['medium', 'direct'], 'Direct sun is best. It also copes with medium to bright light.'],
])('light %j, copes %j', (light, copes, words) => {
  expect(text.care.lightBest({ light, copes })).toBe(words);
});

test('the lowest temperature reads well above, at and below zero', () => {
  expect([10, 0, -9].map(text.care.lowestAbove)).toEqual(['Keep it above 10 °C', 'Keep it free of frost', 'Can stay outside down to −9 °C']);
});

test('search results are counted in words', () => {
  expect(text.library.holds(52_809, 150)).toBe('52,000 plant names, 150 full care guides');
  expect(text.library.found(1, 1)).toBe('1 care guide and 1 more name');
  expect(text.library.found(0, 1_200)).toBe('No care guides and 1,200 more names');
  expect(text.library.found(41, 0)).toBe('41 care guides');
});
