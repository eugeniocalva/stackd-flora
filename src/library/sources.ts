import type { From } from './types.ts';

/** Universities and one veterinary manual. Facts only: no text of theirs is in the app. */
export const SOURCES = {
  nc: ['NC State Extension', 'Gardener Plant Toolbox', 'https://plants.ces.ncsu.edu/'],
  ga: ['University of Georgia', 'Growing Indoor Plants with Success', 'https://fieldreport.caes.uga.edu/publications/B1318/growing-indoor-plants-with-success/'],
  ne: ['University of Nebraska', 'Guide to Growing Houseplants', 'https://extensionpubs.unl.edu/publication/g2205/2013/html/view'],
  md: ['University of Maryland', 'Temperature and Humidity for Indoor Plants', 'https://extension.umd.edu/resource/temperature-and-humidity-indoor-plants'],
  ps: ['Penn State', 'Overwintering Plants in Containers', 'https://extension.psu.edu/overwintering-plants-in-containers'],
  tn: ['University of Tennessee', 'Growing Indoor Plants with Pets', 'https://uthort.tennessee.edu/wp-content/uploads/sites/228/2025/10/W1128C.pdf'],
  cl: ['Clemson University', 'Pet-Safe Indoor Houseplants', 'https://hgic.clemson.edu/pet-safe-indoor-houseplants-whats-safe-for-cats-and-dogs/'],
  fl: ['University of Florida', 'Houseplants Poisonous to Cats and Dogs', 'https://sfyl.ifas.ufl.edu/media/sfylifasufledu/st-johns/horticulture/pdf/Hort-14--Houseplants,-Pets,-and-Poison.pdf'],
  me: ['Merck Veterinary Manual', 'Poisonous Houseplants and Ornamentals', 'https://www.merckvetmanual.com/multimedia/table/poisonous-houseplants-and-ornamentals'],
  gp: ['University of Georgia', 'These 25+ plants are toxic to pets', 'https://fieldreport.caes.uga.edu/news/these-25-plants-are-toxic-to-pets/'],
  il: ['University of Illinois', 'Plants and Pet Safety', 'https://extension.illinois.edu/sites/default/files/plants_and_pet_safety.pdf'],
} as const satisfies Record<string, readonly [who: string, what: string, url: string]>;

export type SourceId = keyof typeof SOURCES;

/** Every source of a guide with the facts it backs, in the order of SOURCES. */
export function sourcesOf(from: From): [SourceId, (keyof From)[]][] {
  const facts = Object.entries(from) as [keyof From, string][];
  return (Object.keys(SOURCES) as SourceId[])
    .map((id): [SourceId, (keyof From)[]] => [id, facts.filter(([, ids]) => ids.split(' ').includes(id)).map(([fact]) => fact)])
    .filter(([, backed]) => backed.length);
}

export const sourceUrl = (id: SourceId, page?: string) => SOURCES[id][2] + (id === 'nc' && page ? `plants/${page}/` : '');
