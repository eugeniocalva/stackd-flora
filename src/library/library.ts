import { GENERA } from './genera.ts';
import { GUIDES } from './guides.ts';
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
