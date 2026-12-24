import { describe, expect, test } from 'vitest';
import { addDays, daysBetween, type Check, type Finding } from './plants.ts';
import { nextCheck, type Setting } from './watering.ts';

const SUMMER = '2026-06-10';
const WINTER = '2026-12-10';
/** Every factor is 1: a plastic pot of 11 to 17 cm, nothing known about the place. 8 days. */
const plain: Setting = { water: 'surface', best: ['medium', 'medium'], potSize: 'medium', material: 'plastic' };

/** "dry 0, moist 8" is dry on the first day and still moist eight days later. */
const after = (start: string, story: string): Check[] =>
  story.split(', ').map((part, i) => {
    const [found, day] = part.split(' ');
    return { id: String(i), found: found as Finding, on: addDays(start, Number(day)) };
  });
/** The wait after water on a day, and the reasons for it. */
const wait = (setting: Partial<Setting>, on = SUMMER) => nextCheck({ ...plain, ...setting }, after(on, 'dry 0'), on).wait;
const why = (setting: Partial<Setting>, on = SUMMER) => wait(setting, on).steps.map((step) => `${step.why} ${step.days}`);
/** The day of the next look, counted from the first one. */
const next = (story: string, setting: Partial<Setting> = {}) => daysBetween(SUMMER, nextCheck({ ...plain, ...setting }, after(SUMMER, story), addDays(SUMMER, 100)).on);

describe('every factor', () => {
  test('the usual wait depends on how dry the plant likes it', () => {
    expect((['wet', 'moist', 'soak', 'surface', 'third', 'dry'] as const).map((water) => wait({ water }).days)).toEqual([3, 5, 7, 8, 11, 18]);
    expect(why({})).toEqual(['usual 8']);
  });
  test('light: darker than it likes takes longer, brighter is quicker', () => {
    expect((['dark', 'low', 'medium', 'bright', 'direct'] as const).map((light) => wait({ light: () => light }).days)).toEqual([12, 10, 8, 7, 6]);
    expect(why({ light: () => 'low' })).toEqual(['usual 8', 'light 2']);
    // A cactus in the sun it likes is not in a hurry.
    expect(wait({ water: 'dry', best: ['direct', 'direct'], light: () => 'direct' }).days).toBe(18);
  });
  test('season: short days take longer, on either side of the world', () => {
    expect(why({ latitude: 42, outdoors: true }, WINTER)).toEqual(['usual 8', 'season 2']);
    expect(wait({ latitude: 42 }, SUMMER).days).toBe(8);
    expect(why({ latitude: -42, outdoors: true }, SUMMER)).toEqual(['usual 8', 'season 2']);
    expect(wait({ latitude: 65, outdoors: true }, WINTER).days).toBe(11); // never more than 40% longer
    expect(wait({ latitude: 1 }, WINTER).days).toBe(8);
  });
  test('air: heated rooms are dry, balconies are not heated', () => {
    expect(why({ latitude: 42 }, WINTER)).toEqual(['usual 8', 'season 2', 'air -1']);
  });
  test('pot size and material', () => {
    expect((['small', 'medium', 'large', 'huge'] as const).map((potSize) => wait({ potSize }).days)).toEqual([6, 8, 10, 11]);
    expect((['plastic', 'terracotta', 'glazed', 'selfWatering'] as const).map((material) => wait({ material }).days)).toEqual([8, 6, 8, 13]);
    expect(wait({ potSize: undefined, material: undefined }).days).toBe(8);
    expect(wait({ water: 'soak', potSize: 'huge', material: 'terracotta' }).days).toBe(7);
  });
  test('guesses together stay within limits', () => {
    expect(why({ latitude: 60, outdoors: true, potSize: 'huge', material: 'selfWatering' }, WINTER)).toContainEqual(expect.stringMatching(/^limit -\d+$/));
    expect(wait({ latitude: 60, outdoors: true, potSize: 'huge', material: 'selfWatering' }, WINTER).days).toBe(20);
  });
  test('the reasons always add up to the wait', () => {
    for (const water of ['wet', 'moist', 'soak', 'surface', 'third', 'dry'] as const)
      for (const potSize of [undefined, 'small', 'medium', 'large', 'huge'] as const)
        for (const material of [undefined, 'plastic', 'terracotta', 'glazed', 'selfWatering'] as const)
          for (const light of [undefined, 'dark', 'direct'] as const)
            for (const story of ['dry 0', 'dry 0, moist 60', 'dry 0, parched 1']) {
              const { days, steps } = nextCheck({ ...plain, water, potSize, material, light: () => light, latitude: 45 }, after(WINTER, story), WINTER).wait;
              expect(steps.reduce((sum, step) => sum + step.days, 0)).toBe(days);
              expect(days).toBeGreaterThanOrEqual(1);
            }
  });
});

describe('learning from what you find', () => {
  test('dry on the day changes nothing', () => {
    expect(next('dry 0')).toBe(8);
    expect(next('dry 0, dry 8')).toBe(16);
    expect(next('dry 0, dry 8, dry 16')).toBe(24);
  });
  test('still moist: looks again in two days, and waits 15% longer from then on', () => {
    expect(next('dry 0, moist 8')).toBe(10);
    expect(next('dry 0, moist 8, dry 10')).toBe(19);
    expect(next('dry 0, moist 8, moist 10, dry 12')).toBe(23);
    expect(next('dry 0, moist 18', { water: 'dry' })).toBe(21); // a long wait is stretched by more than two days
  });
  test('still moist before we would have asked is no news', () => {
    expect(next('dry 0, moist 3')).toBe(8);
    expect(next('dry 0, moist 3, dry 8')).toBe(16);
    expect(next('dry 0, moist 7')).toBe(9);
  });
  test('bone dry: 15% shorter', () => {
    expect(next('dry 0, parched 8')).toBe(15);
    expect(next('dry 0, parched 8, parched 15')).toBe(21);
    expect(next('dry 0, parched 10')).toBe(17); // two days late still says something
    expect(next('dry 0, parched 30')).toBe(38); // after a holiday it says nothing about the wait
  });
  test('dry early: as short as it really was', () => {
    expect(next('dry 0, dry 5')).toBe(10);
    expect(next('dry 0, dry 1')).toBe(5); // but never less than half
  });
  test('dry late says nothing about the days before', () => {
    expect(next('dry 0, dry 20')).toBe(28);
  });
  test('watering without looking teaches nothing', () => {
    expect(next('dry 0, unseen 3')).toBe(11);
    expect(next('unseen 0, moist 8, unseen 10')).toBe(19);
  });
  test('two notes on one day do not count as a wait', () => {
    expect(next('dry 0, dry 0')).toBe(8);
    expect(next('dry 0, moist 0')).toBe(8);
    expect(next('dry 0, moist 8, dry 8')).toBe(16); // it dried on the eighth day after all
  });
  test('a plant that never seems to dry waits twice as long at most', () => {
    const story = ['dry 0', ...Array.from({ length: 20 }, (_, i) => `moist ${8 + 2 * i}`), 'dry 50'].join(', ');
    expect(next(story)).toBe(66);
  });
  test('the order you note things in does not matter, only their days', () => {
    const checks = after(SUMMER, 'dry 0, moist 8, dry 10');
    const on = (list: Check[]) => nextCheck(plain, list, SUMMER).on;
    expect(on([checks[2], checks[0], checks[1]])).toBe(on(checks));
  });
});

test('a plant that moved starts to learn again, from its last water', () => {
  const story = 'dry 0, moist 8, moist 10, moist 13, dry 20';
  expect(next(story)).toBeGreaterThan(20 + 8);
  expect(next(story, { since: addDays(SUMMER, 21) })).toBe(20 + 8);
  expect(next(`${story}, dry 26`, { since: addDays(SUMMER, 15) })).toBe(26 + 6); // learned in the new place only
});

test('uses the light of the day it got water', () => {
  const light = (on: string) => (on < addDays(SUMMER, 5) ? ('low' as const) : undefined);
  expect(next('dry 0', { light })).toBe(10);
  expect(next('dry 0, dry 10', { light })).toBe(10 + 8);
});

describe('without a known watering', () => {
  test('looks today, and after "still moist" sooner than usual', () => {
    expect(nextCheck(plain, undefined, SUMMER)).toMatchObject({ on: SUMMER, watered: undefined });
    expect(nextCheck(plain, [], SUMMER).on).toBe(SUMMER);
    expect(next('moist 0')).toBe(3);
    expect(next('moist 0', { water: 'wet' })).toBe(2);
    expect(next('moist 0', { water: 'dry' })).toBe(6);
  });
  test('does not learn from it', () => {
    expect(next('moist 0, moist 3, dry 6')).toBe(14);
  });
});

/** A steady kind of chance, so a failure can be repeated. */
function dice(seed: number) {
  let state = seed;
  return () => (state = (state * 48_271) % 2_147_483_647) / 2_147_483_647;
}

// 8 in 10 here, and fewer than 6 in 10 when nothing is learned.
test('in the second week and after, at least 7 of 10 looks find dry soil', () => {
  const roll = dice(7);
  let [dry, all, parched] = [0, 0, 0];
  for (let i = 0; i < 600; i++) {
    const water = (['moist', 'surface', 'surface', 'third', 'dry'] as const)[i % 5];
    const setting = { ...plain, water };
    // How long this pot really lasts: from 40% shorter to 65% longer than we think, and never twice the same.
    const really = nextCheck(setting, after(SUMMER, 'dry 0'), SUMMER).wait.days * Math.exp((roll() - 0.5) * 1);
    const lasts = () => really * (0.9 + 0.2 * roll());
    const checks = after(SUMMER, 'dry 0');
    let [watered, pot] = [SUMMER, lasts()];
    for (;;) {
      const { on } = nextCheck(setting, checks, SUMMER);
      const day = daysBetween(SUMMER, on);
      if (day > 60) break;
      const held = daysBetween(watered, on);
      const found: Finding = held < pot ? 'moist' : held > pot * 1.4 ? 'parched' : 'dry';
      checks.push({ id: String(checks.length), on, found });
      if (day >= 7) {
        all++;
        if (found !== 'moist') dry++;
        if (found === 'parched') parched++;
      }
      if (found !== 'moist') [watered, pot] = [on, lasts()];
    }
  }
  expect(dry / all).toBeGreaterThan(0.7);
  expect(parched / all).toBeLessThan(0.1);
});

describe('weather', () => {
  /** "rain 3 25" is 25 mm on the third day after the first water, "hot 1-4" is 33 degrees on four days. */
  const weather = (story: string) => {
    const parts = story.split(', ').map((part) => part.split(' '));
    return (on: string) => {
      const day = daysBetween(SUMMER, on);
      const rain = parts.find(([what, when]) => what === 'rain' && Number(when) === day);
      const hot = parts.some(([what, when]) => what === 'hot' && day >= Number(when.split('-')[0]) && day <= Number(when.split('-')[1]));
      return { high: hot ? 33 : 24, rain: rain ? Number(rain[2]) : 0 };
    };
  };
  const look = (story: string, today: number, checks = 'dry 0', more: Partial<Setting> = {}) => {
    const { on, wait, every } = nextCheck({ ...plain, weather: weather(story), ...more }, after(SUMMER, checks), addDays(SUMMER, today));
    expect(wait.steps.reduce((sum, step) => sum + step.days, 0)).toBe(wait.days);
    expect(every).toBe(8);
    return daysBetween(SUMMER, on);
  };
  test('ordinary days change nothing', () => {
    expect(look('hot 90-91', 3)).toBe(8);
    expect(nextCheck({ ...plain, weather: weather('hot 90-91') }, after(SUMMER, 'dry 0'), SUMMER).wait.steps).toEqual([{ why: 'usual', days: 8 }]);
  });
  test('heat dries it sooner, also before it comes', () => {
    expect(look('hot 1-20', 0)).toBe(6);
    expect(look('hot 1-3', 0)).toBe(7);
  });
  test('a soak starts the wait again, half a soak gives back half, and a shower nothing', () => {
    expect(look('rain 5 21', 5)).toBe(13);
    expect(look('rain 5 10.5', 5)).toBe(12);
    expect(look('rain 1 40', 1)).toBe(9); // a pot is never more than full
    expect(look('rain 5 4', 5)).toBe(8);
    // In a huge pot 11 days, and the same half a soak is only a quarter: 3 days instead of 4.
    expect(nextCheck({ ...plain, potSize: 'huge', weather: weather('rain 5 10.5') }, after(SUMMER, 'dry 0'), addDays(SUMMER, 5)).wait.steps.at(-1)).toEqual({ why: 'rain', days: 3 });
  });
  test('a plant that was due is not, once it has rained', () => {
    expect(look('rain 5 1', 9)).toBe(8);
    expect(look('rain 9 21', 9)).toBe(16); // it would be 17, but rain never adds more than one wait
  });
  test('rain never stops the questions for good', () => {
    const wet = Array.from({ length: 40 }, (_, i) => `rain ${i + 1} 30`).join(', ');
    expect(look(wet, 10)).toBe(16);
    const moist = after(SUMMER, 'dry 0, moist 16').map((check) => ({ ...check, weathered: true as const }));
    expect(daysBetween(SUMMER, nextCheck({ ...plain, weather: weather(wet) }, moist, addDays(SUMMER, 16)).on)).toBe(24);
  });
  test('only counts where it stands now, and not for an air plant', () => {
    expect(look('rain 2 21', 5, 'dry 0', { since: addDays(SUMMER, 4) })).toBe(8);
    const soak = { ...plain, water: 'soak' as const, weather: weather('rain 3 21') };
    expect(nextCheck(soak, after(SUMMER, 'dry 0'), addDays(SUMMER, 5)).wait.days).toBe(7);
  });
  test('teaches nothing about the pot', () => {
    const checks = after(SUMMER, 'dry 0, moist 12, dry 20');
    const taught = nextCheck(plain, checks, addDays(SUMMER, 20)).wait.days;
    const not = nextCheck(plain, checks.map((check) => ({ ...check, weathered: true as const })), addDays(SUMMER, 20)).wait.days;
    expect([taught, not]).toEqual([9, 8]);
  });
});
