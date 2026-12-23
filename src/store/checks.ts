// When each of your plants needs a look: what the library knows about it, where it stands,
// and what you found before.
import { bySpot, dayOf, type Day, type Garden, type Plant } from '../engine/plants.ts';
import type { Band } from '../engine/light.ts';
import { nextCheck, type Next } from '../engine/watering.ts';
import { careOf } from '../library/library.ts';
import type { Water } from '../library/types.ts';
import { bandIn, latitudeHere } from './light.ts';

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
  const { potSize, material, movedOn: since } = plant;
  const light = (on: Day) => bandIn(spot, on, latitude);
  const next = nextCheck({ water, best: [...best], light, potSize, material, outdoors: spot?.outdoors, latitude, since }, plant.checks, today);
  return { plant, water, light: light(next.watered ?? today), ...next };
}

/** Every plant at home, spot by spot, so you can go round the rooms. */
export function looksOf(garden: Garden, today: Day): Look[] {
  const latitude = latitudeHere();
  return bySpot(garden).flatMap(({ plants }) => plants.map((plant) => lookOf(plant, garden, today, latitude)));
}

export const dueOn = (looks: Look[], day: Day) => looks.filter(({ on }) => on <= day);

/** What the reminders need to know. */
export const dueDays = (garden: Garden, now: Date) => looksOf(garden, dayOf(now)).map(({ plant, on }) => ({ name: plant.name, on }));
