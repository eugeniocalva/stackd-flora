import { describe, expect, test } from 'vitest';
import { isClear, SIGNS, suspects, type Cause, type Known, type Sign, type Soil } from './symptoms.ts';

const first = (seen: Sign[], soil?: Soil, known: Known = {}) => suspects(seen, soil, known)[0]?.cause;

/** As the extension services describe them: Maryland's table, Wisconsin on root rot, Kentucky on pests, Missouri on new plants. */
const TEXTBOOK: [Cause, Sign[], Soil | undefined, Known?][] = [
  ['wet', ['limp'], 'wet'],
  ['wet', ['yellow'], 'wet'],
  ['wet', ['yellow', 'limp', 'drop'], 'wet'],
  ['wet', ['yellow', 'limp'], undefined],
  ['wet', ['soft'], 'moist'],
  ['wet', ['yellow', 'blackFlies', 'limp'], 'wet'],
  ['dry', ['limp'], 'dry'],
  ['dry', ['tips', 'drop'], 'dry'],
  ['dry', ['yellow', 'limp'], 'dry'],
  ['dark', ['leggy'], 'moist'],
  ['dark', ['leggy', 'yellow'], 'moist', { fit: 'dark' }],
  ['sun', ['pale'], 'moist', { fit: 'bright' }],
  ['sun', ['pale', 'spots'], 'dry'],
  ['cold', ['black'], 'moist', { coldNight: true }],
  ['cold', ['black', 'drop'], 'moist'],
  ['new', ['drop'], 'moist', { moved: true }],
  ['new', ['drop', 'yellow'], 'moist', { moved: true, fit: 'copes' }],
  ['air', ['tips'], 'moist', { humidity: 'high', heated: true }],
  ['salts', ['tips'], 'moist', { humidity: 'dry' }],
  ['mites', ['webs', 'yellow'], 'moist'],
  ['mites', ['webs', 'yellow', 'drop'], 'dry'],
  ['mealybugs', ['cotton', 'yellow'], 'moist'],
  ['scale', ['bumps'], undefined],
  ['aphids', ['crowd', 'yellow'], undefined],
  ['whiteflies', ['whiteFlies', 'yellow'], 'moist'],
  ['gnats', ['blackFlies'], 'moist'],
  ['thrips', ['streaks', 'drop'], 'moist'],
  ['slugs', ['holes'], 'moist'],
  ['spots', ['spots'], 'moist'],
  ['mildew', ['powder'], 'moist'],
  ['mould', ['fuzz'], 'moist'],
];

describe('textbook cases', () => {
  test.each(TEXTBOOK)('%s: %j, soil %s', (cause, seen, soil, known) => expect(first(seen, soil, known)).toBe(cause));
  test('every cause has one', () => {
    const all: Cause[] = ['wet', 'dry', 'dark', 'sun', 'cold', 'new', 'air', 'salts', 'mites', 'mealybugs', 'scale', 'aphids', 'whiteflies', 'gnats', 'thrips', 'slugs', 'spots', 'mildew', 'mould'];
    expect(all.filter((cause) => !TEXTBOOK.some(([one]) => one === cause))).toEqual([]);
  });
});

describe('never', () => {
  const signs = Object.values(SIGNS).flat();
  const pairs = signs.flatMap((a) => signs.map((b) => [...new Set([a, b])]));
  const causes = (seen: Sign[], soil?: Soil, known: Known = {}) => suspects(seen, soil, known).map(({ cause }) => cause);
  test('says "too much water" for dry soil, or "too little" for wet soil', () => {
    for (const pair of pairs) {
      // A soft stem is rot, also when the soil has dried since.
      if (!pair.includes('soft')) expect(causes(pair, 'dry'), pair.join()).not.toContain('wet');
      expect(causes(pair, 'wet'), pair.join()).not.toContain('dry');
    }
  });
  test('blames wet soil on a plant that stands in water', () => {
    for (const sign of ['yellow', 'limp', 'drop', 'tips'] as const) expect(causes([sign], 'wet', { bog: true })).not.toContain('wet');
  });
  test('blames the move of a plant that did not move', () => {
    for (const pair of pairs) expect(causes(pair)).not.toContain('new');
  });
  test('names more than three, or something for nothing', () => {
    for (const pair of pairs) expect(suspects(pair, undefined, {}).length).toBeLessThanOrEqual(3);
    expect(suspects([], 'wet', { fit: 'dark', moved: true })).toEqual([]);
  });
});

test('every sign leads somewhere, whatever the soil', () => {
  for (const sign of Object.values(SIGNS).flat()) for (const soil of ['wet', 'moist', 'dry'] as const) expect(suspects([sign, 'yellow'], soil, {}), `${sign}, ${soil}`).not.toEqual([]);
});

test('says "most likely" only when one stands out', () => {
  expect(isClear(suspects(['limp'], 'wet', {}), 'wet')).toBe(true);
  expect(isClear(suspects(['cotton'], undefined, {}))).toBe(true);
  expect(isClear(suspects(['tips'], 'moist', {}), 'moist')).toBe(false);
  expect(isClear(suspects(['soft'], undefined, {}))).toBe(true);
  expect(isClear(suspects(['yellow', 'limp'], undefined, {}))).toBe(false); // first feel the soil
  expect(isClear([])).toBe(false);
});

test('says why, from what you see and what it knows', () => {
  expect(suspects(['limp', 'tips'], 'dry', { late: true })[0]).toEqual({ cause: 'dry', points: 8, signs: ['limp', 'tips'], clues: ['drySoil', 'late'] });
});
