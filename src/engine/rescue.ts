// Looking after a plant that is new or in trouble: when to look again, and how it is doing.
import { addDays, changePlant, daysBetween, newId, type Day, type Garden, type Plant } from './plants.ts';
import { lossOf, type Cause, type Loss } from './symptoms.ts';

export const HOW = ['better', 'same', 'worse'] as const;
export type How = (typeof HOW)[number];

export interface Rescue {
  id: string;
  cause: Cause;
  on: Day;
  /** The steps you ticked, by name. */
  done?: string[];
  looks?: { on: Day; how: How }[];
  end?: { on: Day; how: 'recovered' | 'lost' | 'stopped' };
}

/**
 * Days until the next look. Kentucky treats mites again after 10 days, and scale after 21. The others
 * are ours: thirst shows within two days, while a plant in the dark needs weeks to grow differently.
 */
const EVERY: Record<Cause, number> = {
  dry: 2, wet: 5, cold: 7, new: 7, sun: 14, dark: 21, air: 14, salts: 14,
  mites: 10, scale: 21, mealybugs: 7, aphids: 7, whiteflies: 7, thrips: 7, gnats: 7, slugs: 7, spots: 7, mildew: 7, mould: 7,
};
export const lookAgain = ({ cause, on, looks }: Rescue): Day => addDays(looks?.at(-1)?.on ?? on, EVERY[cause]);

export const rescueOf = ({ status, rescues }: Pick<Plant, 'status' | 'rescues'>): Rescue | undefined =>
  status === 'home' ? rescues?.findLast(({ end }) => !end) : undefined;

/** Worse, or twice the same: the cause may be another one. */
export function isStuck({ looks = [] }: Rescue): boolean {
  const [last, before] = [looks.at(-1), looks.at(-2)];
  return last?.how === 'worse' || (last?.how === 'same' && before?.how === 'same');
}
/** Twice better in a row: time to ask whether it has recovered. */
export const isMending = ({ looks = [] }: Rescue): boolean => looks.length > 1 && looks.slice(-2).every(({ how }) => how === 'better');

/** After it came home, moved or got another pot. */
export const STAGES = [3, 7, 14, 30] as const;
export type Stage = (typeof STAGES)[number];
/** An answer to the last one that comes later than this no longer says much. */
const TOO_LATE = 45;

export interface Settling {
  since: Day;
  /** It was yours already, and only moved. */
  moved: boolean;
  stage: Stage;
  /** The day of that look: today or earlier when it is time. */
  on: Day;
}
export function settling({ status, gotOn = '', movedOn = '', fine = [] }: Pick<Plant, 'status' | 'gotOn' | 'movedOn' | 'fine'>, today: Day): Settling | undefined {
  const since = gotOn >= movedOn ? gotOn : movedOn;
  if (status !== 'home' || !since || since > today) return undefined;
  const days = daysBetween(since, today);
  if (days > TOO_LATE) return undefined;
  const open = STAGES.filter((stage) => !fine.some((on) => on >= addDays(since, stage)));
  // When several were missed, only the latest one is worth asking.
  const stage = open.findLast((one) => one <= days) ?? open[0];
  return stage && { since, moved: since !== gotOn, stage, on: addDays(since, stage) };
}

/** The next look at how a plant is doing. A rescue plan comes before settling in. */
export type Visit = { on: Day } & ({ rescue: Rescue } | { settling: Settling });
export function visitOf(plant: Plant, today: Day): Visit | undefined {
  const rescue = rescueOf(plant);
  if (rescue) return { on: lookAgain(rescue), rescue };
  const stage = settling(plant, today);
  return stage && { on: stage.on, settling: stage };
}

/** In words rather than in percent, and only when there is a reason. */
export type Doing = 'help' | 'watch';
export const doing = (plant: Plant): Doing | undefined => {
  const rescue = rescueOf(plant);
  return rescue && (rescue.looks?.at(-1)?.how === 'better' ? 'watch' : 'help');
};

// ---- Changes to the garden

const changeRescue = (garden: Garden, id: string, rescue: string, change: (one: Rescue) => Rescue): Garden =>
  changePlant(garden, id, (plant) => ({ ...plant, rescues: plant.rescues?.map((one) => (one.id === rescue ? change(one) : one)) }));

/** A new plan takes the place of the one that was open. */
export const startRescue = (garden: Garden, id: string, cause: Cause, today: Day): Garden =>
  changePlant(garden, id, (plant) => ({
    ...plant,
    rescues: [...(plant.rescues ?? []).map((one) => (one.end ? one : { ...one, end: { on: today, how: 'stopped' as const } })), { id: newId(), cause, on: today }],
  }));
export const tickStep = (garden: Garden, id: string, rescue: string, step: string): Garden =>
  changeRescue(garden, id, rescue, ({ done = [], ...one }) => ({ ...one, done: done.includes(step) ? done.filter((name) => name !== step) : [...done, step] }));
/** One look a day: a second one corrects the first. */
export const noteLook = (garden: Garden, id: string, rescue: string, on: Day, how: How): Garden =>
  changeRescue(garden, id, rescue, ({ looks = [], ...one }) => ({ ...one, looks: [...looks.filter((look) => look.on !== on), { on, how }] }));
/** Takes back the answer of a day. */
export const unnoteLook = (garden: Garden, id: string, rescue: string, on: Day): Garden =>
  changeRescue(garden, id, rescue, (one) => ({ ...one, looks: one.looks?.filter((look) => look.on !== on) }));
export const endRescue = (garden: Garden, id: string, rescue: string, today: Day, how: 'recovered' | 'stopped'): Garden =>
  changeRescue(garden, id, rescue, (one) => ({ ...one, end: { on: today, how } }));
/** Takes back the end of a plan, unless another one began meanwhile. */
export const reopenRescue = (garden: Garden, id: string, rescue: string): Garden =>
  changePlant(garden, id, (plant) => (rescueOf(plant) ? plant : { ...plant, rescues: plant.rescues?.map(({ end, ...one }) => (one.id === rescue ? one : { ...one, ...(end && { end }) })) }));
export const noteFine = (garden: Garden, id: string, today: Day): Garden =>
  changePlant(garden, id, ({ fine = [], ...plant }) => ({ ...plant, fine: fine.includes(today) ? fine : [...fine, today] }));
export const unnoteFine = (garden: Garden, id: string, today: Day): Garden =>
  changePlant(garden, id, (plant) => ({ ...plant, fine: plant.fine?.filter((on) => on !== today) }));

// ---- Past plants

/** What killed two or more of your plants, and more than anything else did. */
export function pattern(plants: Plant[]): { cause: Loss; count: number; of: number } | undefined {
  const died = plants.filter(({ status, end }) => status === 'past' && end?.why === 'died' && end.cause).map(({ end }) => end!.cause!);
  const counts = [...new Set(died)].map((cause) => ({ cause, count: died.filter((one) => one === cause).length, of: died.length })).sort((a, b) => b.count - a.count);
  const [first, second] = counts;
  return first?.count > 1 && first.count > (second?.count ?? 0) ? first : undefined;
}
export const lossNow = (plant: Plant): Loss | undefined => {
  const rescue = rescueOf(plant);
  return rescue && lossOf(rescue.cause);
};
