// The light in your spots, and which plants would do well in it.
import { bandOf, fitOf, type Band, type Fit } from '../engine/light.ts';
import { dayOf, type Day, type Garden, type Measured, type Plant, type Spot } from '../engine/plants.ts';
import { latitudeOf, sameSeason } from '../engine/season.ts';
import { GUIDES } from '../library/guides.ts';
import { careOf, ownGuide } from '../library/library.ts';
import { coldLimit } from '../engine/weather.ts';
import type { Guide } from '../library/types.ts';
import { limitOf } from './dangers.ts';
import { weatherNow } from './weather.ts';

/** From the place you chose for the weather, or else roughly from the time zone. */
export const latitudeHere = () => weatherNow()?.place?.latitude ?? latitudeOf(Intl.DateTimeFormat().resolvedOptions().timeZone);

export const dayMeasured = ({ at }: Measured): Day => dayOf(new Date(at));
export const newest = (readings: Measured[] = []): Measured[] => readings.toSorted((a, b) => b.at.localeCompare(a.at));

/** The newest reading that says something about a day: one from the same season. */
export const readingOn = (spot: Spot | undefined, on: Day, latitude = latitudeHere()): Measured | undefined =>
  newest(spot?.readings).find((reading) => sameSeason(dayMeasured(reading), on, latitude));

/** The reading to show for a spot. `old` is one from another season, which no longer counts. */
export function lightIn(spot: Spot | undefined, today: Day): { reading?: Measured; old: boolean } {
  const now = readingOn(spot, today);
  return { reading: now ?? newest(spot?.readings)[0], old: !now && !!spot?.readings?.length };
}

export interface Fitting {
  plant: Plant;
  /** Missing when we do not know what the plant needs. */
  fit?: Fit | 'cold';
}
const ORDER: Fitting['fit'][] = ['good', 'copes', 'cold', 'dark', 'bright', undefined];

/** `night` is the coldest one ahead, for a spot outside. */
const fitting = (plants: Plant[], band: Band, night = Infinity): Fitting[] =>
  plants
    .map((plant): Fitting => {
      const care = careOf(plant);
      if (!care) return { plant };
      const fit = fitOf(care, band);
      return { plant, fit: (fit === 'good' || fit === 'copes') && night < limitOf(plant) ? 'cold' : fit };
    })
    .sort((a, b) => ORDER.indexOf(a.fit) - ORDER.indexOf(b.fit) || a.plant.name.localeCompare(b.plant.name, 'en', { numeric: true }));

/** The plants that stand in a spot. */
export const livingIn = ({ plants }: Garden, spot: Spot, band: Band, night?: number): Fitting[] =>
  fitting(plants.filter((plant) => plant.status === 'home' && plant.spot === spot.id), band, night);

/** Every other plant you have, want or ordered, those that would do best first. */
export const wouldLive = ({ plants }: Garden, spot: Spot | undefined, band: Band, night?: number): Fitting[] =>
  fitting(plants.filter((plant) => plant.status !== 'past' && !(spot && plant.status === 'home' && plant.spot === spot.id)), band, night).filter(({ fit }) => fit);

const EFFORT = { easy: 0, some: 1, fussy: 2 };
/** Plants from the library you do not have yet that are at their best in a light, the easiest first. */
export function ideas({ plants }: Garden, band: Band, outdoors: boolean, night = Infinity): Guide[] {
  const have = new Set(plants.map((plant) => ownGuide(plant)?.id));
  return GUIDES.filter((guide) => fitOf(guide, band) === 'good' && !have.has(guide.id) && (!outdoors || (guide.outdoors && night >= coldLimit(guide.lowest))))
    .sort((a, b) => EFFORT[a.effort] - EFFORT[b.effort])
    .slice(0, 4);
}

export const bandIn = (spot: Spot | undefined, on: Day, latitude?: number): Band | undefined => {
  const reading = readingOn(spot, on, latitude);
  return reading && bandOf(reading.lux);
};
