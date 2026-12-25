// From what the plant model makes of a photo to the few plants Flora suggests.
import { GENERA } from './genera.ts';
import { GUIDES } from './guides.ts';
import { ownGuide } from './library.ts';
import { allNames, type Name } from './search.ts';
import type { Guide } from './types.ts';

export interface Suggestion {
  plant: Guide | Name;
  /** How likely, up to 1. */
  share: number;
}

/** From here on the first suggestion was right in 9 of 10 test photos or more, so Flora may say "Most likely". */
const SURE = 0.8;
const MOST = 3;
/** Below this it is noise. */
const LEAST = 0.01;
/** A plant you would hardly have at home, or one Flora has no care for, has to look ten times as likely. */
const RARE = 0.1;

const whole = new Map(GUIDES.filter((guide) => !guide.name.includes(' ')).map((guide) => [guide.name, guide]));
const genusOf = (name: string) => name.split(' ')[0];

/**
 * The guide for a name the model knows, by scientific names only. An everyday name would lead from a wild geranium
 * to the one on the balcony, which is another plant.
 */
export const guideSeen = (name: string): Guide | undefined => ownGuide({ species: name }) ?? whole.get(genusOf(name));

export const hasCare = (name: string) => Object.hasOwn(GENERA, genusOf(name));

/** The likeliest plants, best first. With more photos of one plant, each counts the same. */
export function suggestions(names: string[], indoor: boolean[], photos: Float32Array[]): { sure: boolean; plants: Suggestion[] } {
  const found = new Map<Guide | string, number>();
  for (const shares of photos) {
    const weighed = names.map((name, i) => shares[i] * (guideSeen(name) ? 1 : (indoor[i] ? 1 : RARE) * (hasCare(name) ? 1 : RARE)));
    const all = weighed.reduce((a, b) => a + b, 0);
    names.forEach((name, i) => {
      const plant = guideSeen(name) ?? name;
      found.set(plant, (found.get(plant) ?? 0) + weighed[i] / all / photos.length);
    });
  }
  const best = [...found].sort(([, a], [, b]) => b - a).slice(0, MOST);
  return {
    sure: best[0][1] >= SURE,
    plants: best.filter(([, share], i) => i === 0 || share >= LEAST).map(([plant, share]) => ({ plant: typeof plant === 'string' ? named(plant) : plant, share })),
  };
}

const named = (name: string): Name => allNames().find((one) => one.name === name) ?? { genus: genusOf(name), name, text: '' };
