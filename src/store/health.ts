// What Flora already knows when a plant looks unwell, and which plants need a visit.
import { fitOf } from '../engine/light.ts';
import { addDays, daysBetween, type Day, type Garden, type Plant } from '../engine/plants.ts';
import { visitOf, type Visit } from '../engine/rescue.ts';
import { isHeated } from '../engine/season.ts';
import type { Known } from '../engine/symptoms.ts';
import { coldLimit } from '../engine/weather.ts';
import { careOf, ownGuide } from '../library/library.ts';
import { lookOf } from './checks.ts';
import { bandIn, latitudeHere } from './light.ts';
import { daysNow } from './weather.ts';

const MONTH = 30;
/** Cold can show up to a week later (Maryland Extension). */
const COLD_SHOWS = 7;

export function knownOf(plant: Plant, garden: Garden, today: Day): Known {
  const care = careOf(plant);
  const spot = garden.spots.find(({ id }) => id === plant.spot);
  const latitude = latitudeHere();
  const band = bandIn(spot, today, latitude);
  const look = lookOf(plant, garden, today, latitude);
  const recent = (day?: Day) => !!day && day <= today && daysBetween(day, today) <= MONTH;
  const nights = spot?.outdoors ? daysNow(today).filter(({ on }) => on < today && on >= addDays(today, -COLD_SHOWS)) : [];
  return {
    fit: care && band && fitOf(care, band),
    bog: care?.water === 'wet',
    humidity: care?.humidity,
    heated: !spot?.outdoors && latitude !== undefined && isHeated(latitude, today),
    moved: recent(plant.gotOn) || recent(plant.movedOn),
    coldNight: nights.some(({ night }) => night !== undefined && night < coldLimit(care?.lowest)),
    late: !!look.watered && daysBetween(look.on, today) > 2,
    watch: ownGuide(plant)?.watch,
  };
}

/** Whether you said today how it is doing. */
export const visitedOn = ({ fine, rescues }: Plant, today: Day): boolean =>
  !!fine?.includes(today) || !!rescues?.some(({ looks }) => looks?.some(({ on }) => on === today));

export interface Visited {
  plant: Plant;
  visit: Visit;
}
/** The plants to visit by today, those in trouble first. */
export const visitsOn = ({ plants }: Garden, today: Day): Visited[] =>
  plants
    .flatMap((plant) => {
      const visit = visitOf(plant, today);
      return visit && visit.on <= today ? [{ plant, visit }] : [];
    })
    .sort((a, b) => Number('settling' in a.visit) - Number('settling' in b.visit) || a.visit.on.localeCompare(b.visit.on));
