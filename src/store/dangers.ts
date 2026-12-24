// Which of your plants the weather can harm.
import { dayOf, type Day, type Garden, type Plant } from '../engine/plants.ts';
import { coldLimit, dangers, planWarnings, type Danger, type Outside } from '../engine/weather.ts';
import { careOf } from '../library/library.ts';
import { daysNow } from './weather.ts';

export const limitOf = (plant: Plant) => coldLimit(careOf(plant)?.lowest, plant.coldOk);

export function outsideOf({ plants, spots }: Garden): Outside[] {
  const outdoors = new Set(spots.filter((spot) => spot.outdoors).map(({ id }) => id));
  return plants.filter(({ status, spot }) => status === 'home' && spot && outdoors.has(spot)).map((plant) => ({ id: plant.id, name: plant.name, limit: limitOf(plant) }));
}

export const dangersNow = (garden: Garden, now: Date): Danger[] => dangers(daysNow(dayOf(now)), outsideOf(garden), now);
export const warningsFor = (garden: Garden, today: Day, now: Date) => planWarnings(daysNow(today), outsideOf(garden), now);

/** The coldest night of the coming week, as far as the forecast goes. */
export function coldestNight(today: Day): number | undefined {
  const nights = daysNow(today)
    .filter(({ on, night }) => on >= today && night !== undefined)
    .slice(0, 7)
    .map(({ night }) => night!);
  return nights.length ? Math.min(...nights) : undefined;
}
