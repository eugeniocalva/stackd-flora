import type { Kind, Plant } from '../engine/plants.ts';
import { GENERA } from './genera.ts';
import { GUIDES } from './guides.ts';
import { guideCalled, type Name } from './search.ts';
import type { Care, Guide } from './types.ts';

const byId = new Map(GUIDES.map((guide) => [guide.id, guide]));
export const guideOf = (id: string) => byId.get(id)!;

/** The care of a plant we only know by name: its genus's own, or that of the guide its genus borrows. */
export function careOfGenus(genus: string): { care: Care; like?: Guide } {
  const own = GENERA[genus];
  if (!('like' in own)) return { care: own };
  const like = guideOf(own.like);
  return { care: { ...like, page: like.page ?? like.id, pets: own.pets, from: { ...like.from, pets: own.from.pets } }, like };
}

type Named = Pick<Plant, 'guide' | 'species'>;

/** The guide of exactly this plant, also when you typed its scientific name yourself. A later version may have lost the one it was added with. */
export const ownGuide = ({ guide, species = '' }: Named): Guide | undefined =>
  (guide && byId.get(guide)) || (species.trim().includes(' ') ? guideCalled(species) : undefined);

/** What the library knows about one of your plants: its guide, else the care of its genus. Nothing when it knows neither. */
export function knownAs(plant: Named): Guide | Name | undefined {
  const name = plant.species?.trim() ?? '';
  const [first] = name.split(' ');
  const genus = first.charAt(0).toUpperCase() + first.slice(1).toLowerCase();
  const own = ownGuide(plant);
  if (own) return own;
  if (Object.hasOwn(GENERA, genus)) return { genus, name, text: '' };
  // An older genus, still on many labels. A Sansevieria needs the care of the snake plant, not that of a Dracaena, as it is called now.
  return guideCalled(first);
}

/** The care one of your plants needs, from its own guide or its genus. */
export function careOf(plant: Named): Care | undefined {
  const known = knownAs(plant);
  return known && ('genus' in known ? careOfGenus(known.genus).care : known);
}

/** What to fill in when you add a plant from the library. */
export const kindOf = (plant: Guide | Name): Kind =>
  'genus' in plant ? { name: plant.common ?? plant.name, species: plant.name } : { name: plant.common, species: plant.name, guide: plant.id };

/** Guides of the plants a genus is made of, or of the one it borrows from. */
export function relatives(genus: string): Guide[] {
  const same = GUIDES.filter((guide) => guide.name.split(' ')[0] === genus);
  const { like } = careOfGenus(genus);
  return like && !same.includes(like) ? [like, ...same] : same;
}

export const FILTERS = {
  low: (guide: Guide) => guide.copes[0] === 'low',
  pets: (guide: Guide) => guide.pets === 'safe',
  // Easy, and forgives you when you forget to water it.
  tough: (guide: Guide) => guide.effort === 'easy' && (guide.water === 'third' || guide.water === 'dry') && guide.humidity !== 'high',
};
export type Filter = keyof typeof FILTERS;
