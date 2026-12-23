// What is wrong with a plant, from what you see and what Flora already knows about it.
// Each sign points to its causes the way Maryland Extension's table does; the points are ours.
import type { Fit } from './light.ts';
import type { Humidity, Trouble } from '../library/types.ts';

/** On the leaves, how it grows, and what sits on it. */
export const SIGNS = {
  leaves: ['yellow', 'limp', 'drop', 'tips', 'spots', 'pale', 'black', 'holes'],
  growth: ['leggy', 'soft'],
  guests: ['webs', 'cotton', 'bumps', 'crowd', 'whiteFlies', 'blackFlies', 'streaks', 'powder', 'fuzz'],
} as const;
export type Sign = (typeof SIGNS)[keyof typeof SIGNS][number];
export type Soil = 'wet' | 'moist' | 'dry';

export type Pest = Exclude<Trouble, 'rot' | 'rust'>;
export type Cause = 'wet' | 'dry' | 'dark' | 'sun' | 'cold' | 'new' | 'air' | 'salts' | Pest;

/** What Flora knows without asking. */
export interface Known {
  /** The light it stands in, against what it wants. */
  fit?: Fit;
  /** It likes to stand in water, so wet soil is no trouble. */
  bog?: boolean;
  humidity?: Humidity;
  /** Indoors with the heating on. */
  heated?: boolean;
  /** It came home, moved or got another pot in the past month. */
  moved?: boolean;
  /** A night of the past week was too cold for it. */
  coldNight?: boolean;
  /** Its soil has waited for a look for days. */
  late?: boolean;
  /** What its guide warns of. */
  watch?: Trouble[];
}
/** Why a cause is on the list, besides what you see. */
export type Clue = 'wetSoil' | 'drySoil' | 'tooDark' | 'tooBright' | 'coldNight' | 'moved' | 'heated' | 'likesHumid' | 'late' | 'watch';

export interface Suspect {
  cause: Cause;
  points: number;
  signs: Sign[];
  clues: Clue[];
}

/** 4 is a sign that settles it, 1 one that many causes share. */
const POINTS: Record<Cause, Partial<Record<Sign, number>>> = {
  wet: { soft: 4, limp: 2, yellow: 2, blackFlies: 1, drop: 1, spots: 1, tips: 1 },
  dry: { limp: 2, tips: 2, drop: 1, yellow: 1 },
  dark: { leggy: 4, yellow: 1, drop: 1 },
  sun: { pale: 4, spots: 1, tips: 1 },
  cold: { black: 3, limp: 1, drop: 1 },
  new: { drop: 2, limp: 1, yellow: 1 },
  air: { tips: 2 },
  salts: { tips: 2, yellow: 0.5, drop: 0.5 },
  mites: { webs: 4, yellow: 1, drop: 0.5 },
  mealybugs: { cotton: 4, yellow: 0.5 },
  scale: { bumps: 4, yellow: 0.5 },
  aphids: { crowd: 4, yellow: 0.5 },
  whiteflies: { whiteFlies: 4, yellow: 0.5 },
  gnats: { blackFlies: 4 },
  thrips: { streaks: 4 },
  slugs: { holes: 4 },
  spots: { spots: 2.5 },
  mildew: { powder: 4 },
  mould: { fuzz: 4 },
};
export const CAUSES = Object.keys(POINTS) as Cause[];
/** Below this, a cause is only a guess, and Flora does not name it. */
const ENOUGH = 2;
/** From here on, Flora says "most likely" instead of "it may be". */
const SURE = 4;

/** What the soil and the things Flora knows add to a cause, or take away. */
function cluesFor(cause: Cause, soil: Soil | undefined, known: Known): [Clue | undefined, number][] {
  const when = (clue: Clue | undefined, points: number, fits: unknown): [Clue | undefined, number][] => (fits ? [[clue, points]] : []);
  switch (cause) {
    case 'wet':
      return [...when('wetSoil', 3, soil === 'wet' && !known.bog), ...when(undefined, -5, soil === 'dry' || known.bog)];
    case 'dry':
      return [...when('drySoil', 3, soil === 'dry'), ...when('late', 1, known.late && soil !== 'wet'), ...when(undefined, -5, soil === 'wet'), ...when(undefined, -2, soil === 'moist')];
    case 'dark':
      return [...when('tooDark', 2, known.fit === 'dark'), ...when(undefined, -2, known.fit === 'good' || known.fit === 'bright')];
    case 'sun':
      return [...when('tooBright', 2, known.fit === 'bright'), ...when(undefined, -3, known.fit === 'dark')];
    case 'cold':
      return when('coldNight', 3, known.coldNight);
    case 'new':
      return known.moved ? [['moved', 1.5]] : [[undefined, -9]];
    case 'air':
      return [...when('likesHumid', 1, known.humidity === 'high'), ...when('heated', 1, known.heated), ...when(undefined, -2, known.humidity === 'dry')];
    case 'salts':
      return [];
    default:
      return when('watch', 0.5, known.watch?.includes(cause));
  }
}

/** The causes that fit best, three at most. Empty when nothing fits well enough. */
export function suspects(seen: Sign[], soil: Soil | undefined, known: Known): Suspect[] {
  return CAUSES.map((cause): Suspect => {
    const signs = seen.filter((sign) => POINTS[cause][sign]);
    const clues = signs.length ? cluesFor(cause, soil, known) : [];
    const points = [...signs.map((sign) => POINTS[cause][sign]!), ...clues.map(([, more]) => more)].reduce((sum, more) => sum + more, 0);
    return { cause, points, signs, clues: clues.flatMap(([clue]) => clue ?? []) };
  })
    .filter(({ points }) => points >= ENOUGH)
    .sort((a, b) => b.points - a.points)
    .slice(0, 3);
}

/** Whether the first one stands out enough to say "most likely". Too much and too little water look alike until you feel the soil. */
export const isClear = ([first, second]: Suspect[], soil?: Soil): boolean =>
  !!first && first.points >= SURE && first.points > (second?.points ?? 0) && (!!soil || first.signs.includes('soft') || !(first.cause === 'wet' || first.cause === 'dry'));

/** Why plants of yours died, in words short enough to see a pattern. */
export const LOSSES = ['wet', 'dry', 'light', 'cold', 'pests', 'disease'] as const;
export type Loss = (typeof LOSSES)[number];
const LOSS: Partial<Record<Cause, Loss>> = {
  wet: 'wet', gnats: 'wet', dry: 'dry', dark: 'light', sun: 'light', cold: 'cold',
  mites: 'pests', mealybugs: 'pests', scale: 'pests', aphids: 'pests', whiteflies: 'pests', thrips: 'pests', slugs: 'pests',
  spots: 'disease', mildew: 'disease', mould: 'disease',
};
export const lossOf = (cause: Cause): Loss | undefined => LOSS[cause];
