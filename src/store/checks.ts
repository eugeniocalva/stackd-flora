// When each of your plants needs a look: what the library knows about it, where it stands,
// and what you found before.
import { bySpot, dayOf, daysBetween, type Check, type Day, type Garden, type Plant } from '../engine/plants.ts';
import type { Band } from '../engine/light.ts';
import { visitOf } from '../engine/rescue.ts';
import { nextCheck, type Next } from '../engine/watering.ts';
import { careOf } from '../library/library.ts';
import type { Water } from '../library/types.ts';
import { bandIn, latitudeHere } from './light.ts';
import { weatherNow } from './weather.ts';

export interface Look extends Next {
  plant: Plant;
  water: Water;
  /** The light it has stood in since its last water, if there is a reading. */
  light?: Band;
}

/** Without care tips for it, a plant is treated like most houseplants: water when the top of the soil is dry. */
export function lookOf(plant: Plant, { spots }: Garden, today: Day, latitude = latitudeHere()): Look {
  const { water, light: best } = careOf(plant) ?? ({ water: 'surface', light: ['medium', 'medium'] } as const);
  const spot = spots.find(({ id }) => id === plant.spot);
  const { potSize, material, movedOn = '' } = plant;
  const since = movedOn > (spot?.since ?? '') ? movedOn : spot?.since;
  const light = (on: Day) => bandIn(spot, on, latitude);
  const days = spot?.outdoors ? weatherNow()?.got?.days : undefined;
  const weather = days?.length
    ? (on: Day) => {
        const day = days[daysBetween(days[0].on, on)];
        return day?.on === on ? { high: day.high, rain: spot!.rain && on <= today ? day.rain : 0 } : undefined;
      }
    : undefined;
  // From before it came to you, or came back: someone else watered it since.
  const checks = plant.checks?.filter(({ on }) => on >= (plant.gotOn ?? ''));
  const next = nextCheck({ water, best: [...best], light, potSize, material, outdoors: spot?.outdoors, latitude, since, weather }, checks, today);
  return { plant, water, light: light(next.watered ?? today), ...next };
}

/** Notes on a check that rain or heat had a hand in it, while we still know the weather of those days. A note from before stays, unless the check moved to another day. */
export function weathered(check: Check, plant: string, garden: Garden): Check {
  const found = garden.plants.find(({ id }) => id === plant);
  if (!found) return check;
  const old = found.checks?.find(({ id }) => id === check.id);
  if (old && old.on !== check.on) {
    const { weathered: _, ...moved } = check;
    check = moved;
  }
  const before = found.checks?.filter(({ id, on }) => id !== check.id && on <= check.on);
  const { wait } = lookOf({ ...found, checks: before }, garden, check.on);
  return wait.steps.some(({ why }) => why === 'heat' || why === 'rain') ? { ...check, weathered: true } : check;
}

/** Every plant at home, spot by spot, so you can go round the rooms. */
export function looksOf(garden: Garden, today: Day): Look[] {
  const latitude = latitudeHere();
  return bySpot(garden).flatMap(({ plants }) => plants.map((plant) => lookOf(plant, garden, today, latitude)));
}

export const dueOn = (looks: Look[], day: Day) => looks.filter(({ on }) => on <= day);

/** What the reminders need to know: when each plant needs you next, for its soil or for a visit. */
export const dueDays = (garden: Garden, now: Date) =>
  looksOf(garden, dayOf(now)).map(({ plant, on }) => {
    const visit = visitOf(plant, dayOf(now))?.on;
    return { name: plant.name, on: visit && visit < on ? visit : on };
  });
