// Which days get a reminder. They are all planned ahead, because an iPhone app cannot
// wake up by itself at nine to see what is due.
import { addDays, dayOf, daysBetween, type Day } from './plants.ts';

/** iOS keeps the 64 soonest and drops the rest. Some are left for the weather. */
const MOST = 50;
const DAYS_AHEAD = 90;
/** When nothing new is due, the same plants are only brought up again after this many days. */
const REPEAT_AFTER = 3;

export interface Reminder {
  on: Day;
  at: Date;
  /** The names of everything that waits by then. */
  plants: string[];
}

/** One a day at most, and none on a day without a reason. `time` is "09:00" on the phone's own clock. */
export function planReminders(due: { name: string; on: Day }[], time: string, now: Date): Reminder[] {
  const [hour, minute] = time.split(':').map(Number);
  const plan: Reminder[] = [];
  for (let i = 0; i < DAYS_AHEAD && plan.length < MOST; i++) {
    const on = addDays(dayOf(now), i);
    const [year, month, date] = on.split('-').map(Number);
    const at = new Date(year, month - 1, date, hour, minute);
    if (at.getTime() < now.getTime() + 60_000) continue; // iOS would show one from the past at once
    const plants = due.filter((one) => one.on <= on).map((one) => one.name);
    const last = plan.at(-1);
    if (plants.length > (last?.plants.length ?? 0) || (last && daysBetween(last.on, on) >= REPEAT_AFTER)) plan.push({ on, at, plants });
  }
  return plan;
}
