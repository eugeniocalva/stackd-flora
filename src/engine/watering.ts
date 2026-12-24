// When a plant needs a look. The day is worked out from what you found before, and never
// stored. Universities say what makes soil dry faster or slower (docs/flora-poc-plan.md,
// source 2) but give no numbers, so these are our own starting values, to be tuned in FL-7.
import type { Water } from '../library/types.ts';
import type { Band } from './light.ts';
import { addDays, daysBetween, inOrder, type Check, type Day, type Material, type PotSize } from './plants.ts';
import { dayLength, isHeated } from './season.ts';
import { HOT, type DayWeather } from './weather.ts';

/** Days from water to the next look: in summer, in the light it likes, in a plastic pot of 11 to 17 cm. */
const USUAL: Record<Water, number> = { wet: 3, moist: 5, soak: 7, surface: 8, third: 11, dry: 18 };
const LIGHT: Record<Band, number> = { dark: 1.5, low: 1.3, medium: 1, bright: 0.85, direct: 0.7 };
const POT_SIZE: Record<PotSize, number> = { small: 0.8, medium: 1, large: 1.2, huge: 1.4 };
const MATERIAL: Record<Material, number> = { plastic: 1, terracotta: 0.8, glazed: 1, selfWatering: 1.6 };
const HEATED_AIR = 0.9;
/** How much sooner it is dry when every day is hot. */
const HEAT = 0.75;
/** A soak is about 15% of the depth of the pot, in mm of rain. */
const SOAK: Record<PotSize, number> = { small: 14, medium: 21, large: 30, huge: 45 };
/** A shower only wets the top, and leaves keep it off the soil. */
const SHOWER = 5;

/** What we know about a plant and the place where it stands. */
export interface Setting {
  water: Water;
  /** The light it grows best in. */
  best: [Band, Band];
  /** The light where it stands on a day, if a reading says so. */
  light?: (on: Day) => Band | undefined;
  potSize?: PotSize;
  material?: Material;
  outdoors?: boolean;
  latitude?: number;
  /** Since when it stands there, in that pot. */
  since?: Day;
  /** Outdoors: how hot a day was or will be, and how much rain has fallen in the pot. */
  weather?: (on: Day) => Pick<DayWeather, 'high' | 'rain'> | undefined;
}

export type Reason = 'usual' | 'light' | 'season' | 'air' | 'potSize' | 'material' | 'limit' | 'learned' | 'heat' | 'rain';
/** The first step is the usual wait. Each of the others adds days or takes some away, and together they are the whole wait. */
export interface Step {
  why: Reason;
  days: number;
}
export interface Wait {
  days: number;
  steps: Step[];
}

const between = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const whole = (days: number) => Math.max(1, Math.round(days));

function factors({ water, best, light, potSize, material, outdoors, latitude }: Setting, on: Day): [Reason, number][] {
  const band = light?.(on);
  return [
    ['light', band ? LIGHT[band] / ((LIGHT[best[0]] + LIGHT[best[1]]) / 2) : 1],
    // A tenth longer for every hour of daylight that is missing.
    ['season', latitude === undefined ? 1 : between(1 + (12 - dayLength(latitude, on)) / 10, 1, 1.4)],
    ['air', latitude !== undefined && !outdoors && isHeated(latitude, on) ? HEATED_AIR : 1],
    // An air plant does not live in its pot.
    ['potSize', potSize && water !== 'soak' ? POT_SIZE[potSize] : 1],
    ['material', material && water !== 'soak' ? MATERIAL[material] : 1],
  ];
}

/** The wait after water on a day, with the reasons. What you found yourself is not held back by the limit on our guesses. */
function waitFrom(setting: Setting, on: Day, learned = 1): Wait & { exact: number } {
  const usual = USUAL[setting.water];
  let exact = usual;
  const steps: Step[] = [{ why: 'usual', days: whole(usual) }];
  function to(why: Reason, next: number) {
    const days = whole(next) - whole(exact);
    if (days) steps.push({ why, days });
    exact = next;
  }
  for (const [why, factor] of factors(setting, on)) to(why, exact * factor);
  to('limit', between(exact, usual * 0.4, usual * 2.5));
  to('learned', exact * learned);
  return { days: whole(exact), steps, exact };
}

export interface Next {
  on: Day;
  wait: Wait;
  /** The wait without this week's weather. */
  every: number;
  /** When it last got water, if we know. */
  watered?: Day;
  /** When you last found it still moist, if that was after the water. */
  moist?: Day;
}

/** Days until the soil is dry again. Heat dries it faster, and rain refills it. Rain counts once it has fallen, heat as soon as it is forecast. */
function drying({ weather, since = '', potSize = 'medium', water }: Setting, watered: Day, wait: number, today: Day, withRain: boolean): number {
  // An air plant does not live in its pot, so rain does not stay.
  const soak = water === 'soak' ? Infinity : SOAK[potSize];
  const passed = daysBetween(watered, today);
  let dry = 0;
  let due = 0;
  for (let days = 1; !due || days <= passed; days++) {
    const on = addDays(watered, days);
    const day = on >= since ? weather?.(on) : undefined;
    dry += day && day.high >= HOT ? 1 / HEAT : 1;
    if (withRain && day && day.rain >= SHOWER) dry = Math.max(0, Math.min(dry, wait) - wait * Math.min(1, day.rain / soak));
    if (dry < wait - 0.001) due = 0; // six hot days add up to 7.999
    else due ||= days;
  }
  return due;
}

/**
 * The day of the next look. "Still moist" makes the wait 15% longer, "bone dry" 15% shorter,
 * unless you came much too late, and finding it dry early makes it as short as it really was. A
 * plant that moved starts again.
 */
export function nextCheck(setting: Setting, checks: Check[] | undefined, today: Day): Next {
  let learned = 1;
  let watered: Day | undefined;
  let moist: Day | undefined;
  for (const { on, found, weathered } of inOrder(checks)) {
    const held = watered ? daysBetween(watered, on) : 0;
    if (watered && held > 0 && !weathered && watered >= (setting.since ?? '')) {
      const guess = waitFrom(setting, watered).exact;
      const asked = whole(guess * learned);
      // Moist before the day we would have asked is no news.
      if (found === 'moist' && held >= asked) learned *= 1.15;
      if (found === 'dry' || found === 'parched') learned = Math.min(learned, held / guess);
      // Nor is bone dry long after it, when you were away.
      if (found === 'parched' && held <= Math.max(asked + 2, asked * 1.25)) learned *= 0.85;
      learned = between(learned, 0.5, 2);
    }
    if (found === 'moist') moist = on;
    else [watered, moist] = [on, undefined];
  }

  const { days: every, steps } = waitFrom(setting, watered ?? today, learned);
  let days = every;
  if (watered && setting.weather) {
    const hot = drying(setting, watered, every, today, false);
    // Rain never puts off a look by more than one wait: some of it may have missed the pot.
    const latest = Math.max(hot + every, moist ? daysBetween(watered, moist) + every : 0);
    days = Math.min(latest, drying(setting, watered, every, today, true));
    if (hot !== every) steps.push({ why: 'heat', days: hot - every });
    if (days !== hot) steps.push({ why: 'rain', days: days - hot });
  }
  const next = { wait: { days, steps }, every, watered, moist };
  if (watered) {
    const [due, again] = [addDays(watered, days), moist ? addDays(moist, 2) : ''];
    return { ...next, on: due > again ? due : again };
  }
  // We do not know how long ago it got water, so we look right away, and then more often than usual.
  return { ...next, on: moist ? addDays(moist, Math.max(2, Math.round(days / 3))) : today };
}
