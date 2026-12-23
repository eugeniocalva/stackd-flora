import { describe, expect, it } from 'vitest';
import { bandOf, BANDS, fitOf, follow, luxOf, placeInBand, type LightSample } from './light.ts';

const base: LightSample = { at: 0, aperture: 2, exposure: 0.01, iso: 100, offset: 0, adjusting: false };
/** A sample every 100 ms, with one change per moment. */
const run = (count: number, change: (i: number) => Partial<LightSample> = () => ({})) =>
  Array.from({ length: count }, (_, i) => ({ ...base, at: i * 100, ...change(i) }));

describe('luxOf', () => {
  it('follows the exposure formula', () => {
    expect(luxOf(base)).toBeCloseTo(1_000); // 250 × 2² ÷ (0.01 × 100)
  });
  it('doubles when the camera needs half the exposure', () => {
    expect(luxOf({ ...base, exposure: 0.005 })).toBeCloseTo(2_000);
    expect(luxOf({ ...base, iso: 50 })).toBeCloseTo(2_000);
  });
  it('adds light the camera could not expose for, and takes away what was missing', () => {
    expect(luxOf({ ...base, offset: 1 })).toBeCloseTo(2_000);
    expect(luxOf({ ...base, offset: -1 })).toBeCloseTo(500);
  });
});

describe('bands', () => {
  it.each([
    [0, 'dark'], [249, 'dark'], [250, 'low'], [999, 'low'], [1_000, 'medium'], [4_999, 'medium'],
    [5_000, 'bright'], [9_999, 'bright'], [10_000, 'direct'], [120_000, 'direct'],
  ] as const)('%i lux is %s', (lux, band) => {
    expect(bandOf(lux)).toBe(band);
  });
  it('places the marker by ratio and keeps it inside the band', () => {
    expect(placeInBand(500)).toBeCloseTo(0.5); // halfway from 250 to 1,000 in ratios
    expect(placeInBand(1_000)).toBe(0);
    expect(placeInBand(1)).toBe(0);
    expect(placeInBand(900_000)).toBe(1);
  });
});

describe('follow', () => {
  it('waits for the camera to settle, then reads for two seconds', () => {
    const samples = run(40, (i) => ({ adjusting: i < 8 }));
    expect(follow([])).toEqual({ phase: 'settling' });
    expect(follow(samples.slice(0, 8))).toEqual({ phase: 'settling' });
    expect(follow(samples.slice(0, 9))).toEqual({ phase: 'reading' });
    expect(follow(samples.slice(0, 28)).phase).toBe('reading'); // 1.9 s so far
    expect(follow(samples.slice(0, 29)).phase).toBe('done');
  });
  it('starts the two seconds again when the camera adjusts in between', () => {
    const samples = run(40, (i) => ({ adjusting: i === 15 }));
    expect(follow(samples.slice(0, 25)).phase).toBe('reading');
    expect(follow(samples.slice(0, 37)).phase).toBe('done');
  });
  it('ignores what it saw before the camera settled', () => {
    const done = follow(run(40, (i) => ({ adjusting: i < 8, iso: i < 8 ? 3_200 : 100 })));
    expect(done).toMatchObject({ phase: 'done', reading: { steady: true, spread: 0 } });
    expect(done.phase === 'done' && done.reading.lux).toBeCloseTo(1_000);
  });
  it('is not thrown off by a hand passing over the phone', () => {
    const done = follow(run(21, (i) => ({ iso: i === 10 ? 1_600 : 100 })));
    expect(done.phase === 'done' && done.reading.lux).toBeCloseTo(1_000);
  });
  it('gives raw numbers that belong to the lux it reports', () => {
    const done = follow(run(21, (i) => ({ iso: 100 + i })));
    if (done.phase !== 'done') throw new Error('not done');
    expect(luxOf(done.reading.sample)).toBe(done.reading.lux);
    expect(done.reading.sample.iso).toBe(110);
  });
  it('says so when the light keeps moving', () => {
    const done = follow(run(21, (i) => ({ iso: 100 + i * 5 })));
    expect(done).toMatchObject({ phase: 'done', reading: { steady: false } });
  });
  it('gives up after six seconds if the camera never settles', () => {
    const samples = run(70, () => ({ adjusting: true }));
    expect(follow(samples.slice(0, 60)).phase).toBe('settling');
    expect(follow(samples.slice(0, 61))).toMatchObject({ phase: 'done', reading: { steady: false } });
  });
});

it('a plant is at its best, copes, or has too little or too much light', () => {
  const plant = { light: ['medium', 'bright'], copes: ['low', 'bright'] } as const;
  expect(BANDS.map((band) => fitOf({ light: [...plant.light], copes: [...plant.copes] }, band))).toEqual(['dark', 'copes', 'good', 'good', 'bright']);
});
