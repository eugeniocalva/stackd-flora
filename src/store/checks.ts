// When each of your plants needs a look: what the library knows about it, where it stands,
// and what you found before.
import { bySpot, dayOf, type Day, type Garden, type Plant } from '../engine/plants.ts';
import { latitudeOf } from '../engine/season.ts';
import { nextCheck, type Next } from '../engine/watering.ts';
import { careOf } from '../library/library.ts';
import type { Water } from '../library/types.ts';

export interface Look extends Next {
  plant: Plant;
  water: Water;
}

const here = () => latitudeOf(Intl.DateTimeFormat().resolvedOptions().timeZone);

/** Without care tips for it, a plant is treated like most houseplants: water when the top of the soil is dry. */
export function lookOf(plant: Plant, { spots }: Garden, today: Day, latitude = here()): Look {
  const { water, light: best } = careOf(plant) ?? ({ water: 'surface', light: ['medium', 'medium'] } as const);
  const outdoors = spots.find((spot) => spot.id === plant.spot)?.outdoors;
  const { potSize, material } = plant;
  return { plant, water, ...nextCheck({ water, best: [...best], potSize, material, outdoors, latitude }, plant.checks, today) };
}

/** Every plant at home, spot by spot, so you can go round the rooms. */
export function looksOf(garden: Garden, today: Day): Look[] {
  const latitude = here();
  return bySpot(garden).flatMap(({ plants }) => plants.map((plant) => lookOf(plant, garden, today, latitude)));
}

export const dueOn = (looks: Look[], day: Day) => looks.filter(({ on }) => on <= day);

/** What the reminders need to know. */
export const dueDays = (garden: Garden, now: Date) => looksOf(garden, dayOf(now)).map(({ plant, on }) => ({ name: plant.name, on }));
