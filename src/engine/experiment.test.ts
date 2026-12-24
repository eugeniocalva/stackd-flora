import { describe, expect, it } from 'vitest';
import { factorOf, judge, parseLux, toCsv, type Entry } from './experiment.ts';

const entry = (lux: number, meter: number, spot = 'Kitchen'): Entry => ({
  at: '2026-12-22T11:40:00.000Z', spot, meter, lux, spread: 0.02, steady: true,
  model: 'iPhone17,1', aperture: 1.9, exposure: 0.01, iso: 50, offset: 0,
});
/** 30 readings in three spots. The phone is always the same factor too low. */
const thirty = (meterOf = (lux: number) => lux * 1.3) =>
  Array.from({ length: 30 }, (_, i) => {
    const lux = 100 * 1.25 ** i;
    return entry(lux, meterOf(lux), ['Kitchen', 'Bedroom', 'Hall'][i % 3]);
  });

describe('factorOf', () => {
  it('changes nothing before the first reading', () => {
    expect(factorOf([])).toBe(1);
  });
  it('takes the middle ratio, for odd and even counts', () => {
    expect(factorOf([entry(100, 120), entry(100, 150), entry(100, 130)])).toBeCloseTo(1.3);
    expect(factorOf([entry(100, 120), entry(100, 140)])).toBeCloseTo(1.3);
  });
  it('shrugs off one mistyped value', () => {
    const entries = [...thirty(), entry(1_000, 13)];
    expect(factorOf(entries)).toBeCloseTo(1.3);
  });
});

describe('judge', () => {
  it('keeps collecting until there are 30 readings in 3 spots', () => {
    expect(judge([]).verdict).toBe('collecting');
    expect(judge(thirty().slice(1)).verdict).toBe('collecting');
    const oneSpot = thirty().map((one) => ({ ...one, spot: 'Kitchen' }));
    expect(judge(oneSpot).verdict).toBe('collecting');
  });
  it('says go when the phone is off by a steady factor', () => {
    const result = judge(thirty());
    expect(result.verdict).toBe('go');
    expect(result.good).toBe(30);
    expect(result.judged[0].error).toBeCloseTo(0);
  });
  it('says fall back when the phone does not follow the light', () => {
    expect(judge(thirty(() => 800)).verdict).toBe('fallBack');
  });
  it('needs 27 of 30 good, not 26', () => {
    // Ten times off is wrong by both rules: not within 25%, and another band.
    const spoiled = (wrong: number) => thirty().map((one, i) => (i < wrong ? { ...one, meter: one.lux * 13 } : one));
    expect(judge(spoiled(3))).toMatchObject({ good: 27, verdict: 'go' });
    expect(judge(spoiled(4))).toMatchObject({ good: 26, verdict: 'fallBack' });
  });
  it('accepts the right band even when the number is further off', () => {
    const { judged } = judge([entry(1_200, 1_200), entry(1_200, 1_200), entry(4_000, 2_500)]);
    expect(judged[2].error).toBeCloseTo(0.6);
    expect(judged[2].good).toBe(true); // both medium
  });
  it('does not let a reading adjust itself', () => {
    const { judged } = judge([entry(1_000, 1_000), entry(1_000, 3_000)]);
    expect(judged[0].phone).toBeCloseTo(3_000);
    expect(judged[1].phone).toBeCloseTo(1_000);
    expect(judge([entry(1_000, 1_300)]).judged[0].phone).toBe(1_000);
  });
  it('counts spots whatever the capitals or spaces, and bands by the lux meter', () => {
    const result = judge([entry(100, 200, 'Hall'), entry(100, 300, ' hall '), entry(100, 20_000, 'Sill')]);
    expect(result.spots).toBe(2);
    expect(result.perBand).toEqual({ dark: 1, low: 1, medium: 0, bright: 0, direct: 1 });
  });
});

describe('parseLux', () => {
  it.each([
    ['2400', 2_400], ['2,400', 2_400], ['2.400', 2_400], ['12 500', 12_500], ['87.3', 87.3], ['87,3', 87.3],
    ['1.234,5', 1_234.5], ['100,000', 100_000], [' 640 ', 640], ['0.500', 0.5], ['0,125', 0.125], ['12.500,5', 12_500.5],
  ])('reads "%s" as %d', (text, lux) => {
    expect(parseLux(text)).toBe(lux);
  });
  it.each(['', '0', 'abc', '-5', '12lx', '999999', '1.2.3', ','])('refuses "%s"', (text) => {
    expect(parseLux(text)).toBeNull();
  });
});

describe('toCsv', () => {
  it('writes a line per reading and keeps odd spot names in one cell', () => {
    const csv = toCsv([{ ...entry(980, 1_250, 'Sill, "south"'), brightness: 5.1 }]);
    expect(csv.split('\n')).toEqual([
      'at,spot,meter,lux,spread,steady,model,aperture,exposure,iso,offset,brightness,luma',
      '"2026-12-22T11:40:00.000Z","Sill, ""south""",1250,980,0.02,true,"iPhone17,1",1.9,0.01,50,0,5.1,',
    ]);
  });
});
