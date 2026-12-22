import type { Band } from '../engine/light.ts';

export type Water = 'wet' | 'moist' | 'surface' | 'third' | 'dry' | 'soak';
export type Humidity = 'high' | 'normal' | 'dry';
export type Feed = 'often' | 'monthly' | 'little' | 'none';
export type Soil = 'potting' | 'rich' | 'airy' | 'gritty' | 'orchid' | 'bog' | 'none';
export type Pets = 'toxic' | 'disputed' | 'spiny' | 'safe' | 'unknown';
export type Effort = 'easy' | 'some' | 'fussy';
export type Trouble =
  | 'mealybugs' | 'mites' | 'scale' | 'aphids' | 'thrips' | 'whiteflies' | 'gnats' | 'slugs'
  | 'rot' | 'spots' | 'mildew' | 'mould' | 'rust';

export type Fact = 'light' | 'water' | 'humidity' | 'lowest' | 'feed' | 'soil' | 'pets' | 'watch';
/** Which sources back each fact: keys of SOURCES, separated by spaces. */
export type From = Partial<Record<Fact, string>>;

/** A fact without a source is left out, not guessed. */
export interface Care {
  /** Grows best between these two. */
  light: [Band, Band];
  /** Stays alive between these two. */
  copes: [Band, Band];
  water: Water;
  humidity?: Humidity;
  /** Keep it above this, in °C. */
  lowest: number;
  feed?: Feed;
  soil?: Soil;
  pets: Pets;
  /** Its page at NC State, when that is not the id. */
  page?: string;
  from: From;
}

export interface Guide extends Care {
  id: string;
  /** Scientific name. */
  name: string;
  common: string;
  also: string[];
  /** Older and other names, only for searching. */
  find?: string;
  /** Our own judgement, never more than one step from NC State's upkeep rating. */
  effort: Effort;
  watch: Trouble[];
  /** Also lives in a pot on a balcony. */
  outdoors?: true;
  /** Who says what, when the sources disagree about pets. */
  petsNote?: string;
  about: string;
}

/** A genus has its own care, or borrows the guide of a plant in it. Pets are always judged for the whole genus. */
export type Genus = Care | { like: string; pets: Pets; from: From };
