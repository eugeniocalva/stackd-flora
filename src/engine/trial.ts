// Are the checks well timed? docs/flora-poc-plan.md asks for dry soil in 7 of 10 of them.
import { addDays, type Day, type Plant } from './plants.ts';

export const TRIAL = { days: 14, checks: 10, share: 0.7 };

/** The checks of the last two weeks. Watering without a look at the soil says nothing, so it does not count. */
export function timing(plants: Plant[], today: Day): { dry: number; parched: number; of: number; good?: boolean } {
  const found = plants.flatMap(({ checks = [] }) => checks.filter(({ on, found }) => on > addDays(today, -TRIAL.days) && on <= today && found !== 'unseen').map((check) => check.found));
  const dry = found.filter((one) => one === 'dry').length;
  const of = found.length;
  // Bone dry means it was late, so that is no hit either.
  return { dry, parched: found.filter((one) => one === 'parched').length, of, ...(of >= TRIAL.checks && { good: dry / of >= TRIAL.share }) };
}
