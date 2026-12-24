// What the weather means for plants outside. It arrives as hours, because only those say
// which night a cold morning belongs to.
import { addDays, dayOf, type Day } from './plants.ts';

export interface Hour {
  /** When it starts, in milliseconds. */
  at: number;
  /** °C. */
  temperature: number;
  /** mm, melted if it falls as snow. */
  rain: number;
}

export interface DayWeather {
  on: Day;
  high: number;
  /** The coldest from this evening to the next morning. Missing when the forecast ends before that. */
  night?: number;
  /** What has fallen so far. Snow does not count: it does not soak in. */
  rain: number;
  /** What is still expected. */
  coming: number;
}

const EVENING = 18;
const MORNING = 10;

/** How far the sun there is from the phone's clock. Nothing up to three hours: summer time and wide time zones do that at home too. */
function awayBy(longitude: number, now: Date): number {
  const minutes = Math.round(longitude / 15) * 60 + now.getTimezoneOffset();
  const away = ((minutes + 720 + 1440) % 1440) - 720;
  return Math.abs(away) > 180 ? away * 60_000 : 0;
}

/** The days on the phone's own clock, or on that of the place when you are far from it, so its nights stay whole. */
export function daysOf(hours: Hour[], now: Date, longitude?: number): DayWeather[] {
  const away = longitude === undefined ? 0 : awayBy(longitude, now);
  const days = new Map<Day, DayWeather & { until: number }>();
  const dayAt = (on: Day) => {
    if (!days.has(on)) days.set(on, { on, high: -Infinity, rain: 0, coming: 0, until: 0 });
    return days.get(on)!;
  };
  for (const { at, temperature, rain } of hours) {
    const start = new Date(at + away);
    const [on, hour] = [dayOf(start), start.getHours()];
    const day = dayAt(on);
    day.high = Math.max(day.high, temperature);
    if (temperature > 0.5) day[at + 3_600_000 <= now.getTime() ? 'rain' : 'coming'] += rain;
    if (hour >= EVENING || hour < MORNING) {
      const evening = days.get(hour >= EVENING ? on : addDays(on, -1));
      if (evening) [evening.night, evening.until] = [Math.min(evening.night ?? Infinity, temperature), hour];
    }
  }
  return [...days.values()].map(({ until, night, ...day }) => (until === MORNING - 1 ? { ...day, night } : day));
}

/** A forecast is easily two degrees off, and a balcony can be colder than the street. */
const MARGIN = 2;
/** Many guides say 16: that is comfort. Harm to tropical plants begins at 10 (Minnesota Extension). */
const HARM = 10;
/** Without care tips we only warn of frost. */
const FROST = 0;

/** A plant outside should come in when a night gets colder than this. `coldOk` is what you said it can take. */
export const coldLimit = (lowest = FROST, coldOk = Infinity): number => Math.min(Math.min(lowest, HARM) + MARGIN, coldOk);

/** Kansas State calls it a heat wave from 32 °C (90 °F). Pots then dry out much faster. */
export const HOT = 32;
/** Hot enough to warn about. Our own choice: a warning on every summer day would soon be ignored. */
export const TOO_HOT = 35;

export interface Outside {
  id: string;
  name: string;
  limit: number;
}
export interface Danger {
  kind: 'cold' | 'heat';
  /** The day, or the day the night begins. */
  on: Day;
  degrees: number;
  plants: Outside[];
}

const inTheCold = (night: number | undefined, plants: Outside[]) => plants.filter(({ limit }) => night !== undefined && night < limit);

/** What to do something about now: the coldest of this night and the next two, and the first hot day of today and tomorrow. */
export function dangers(days: DayWeather[], plants: Outside[], now: Date): Danger[] {
  if (!plants.length) return [];
  const [today, hour] = [dayOf(now), now.getHours()];
  const near = days.filter(({ on }) => on === today || on === addDays(today, 1));
  // Until the morning, the night that began yesterday goes on.
  const running = hour < MORNING ? days.filter(({ on }) => on === addDays(today, -1)) : [];
  const [coldest] = [...running, ...near].filter(({ night }) => inTheCold(night, plants).length).sort((a, b) => a.night! - b.night!);
  // In the evening the heat of today is over.
  const hot = near.find(({ on, high }) => high >= TOO_HOT && (on !== today || hour < EVENING));
  return [
    ...(coldest ? [{ kind: 'cold' as const, on: coldest.on, degrees: coldest.night!, plants: inTheCold(coldest.night, plants) }] : []),
    ...(hot ? [{ kind: 'heat' as const, on: hot.on, degrees: hot.high, plants }] : []),
  ];
}

export interface Warning extends Danger {
  at: Date;
}

/**
 * The warnings to plan, each at six in the evening before. One per cold spell or heat wave, not one
 * a night: another comes only when more plants are in danger, or when it starts to freeze.
 */
export function planWarnings(days: DayWeather[], plants: Outside[], now: Date): Warning[] {
  const found: Warning[] = [];
  const evening = (on: Day) => new Date(`${on}T${EVENING}:00`);
  days.forEach(({ on, high, night }, i) => {
    const before = days[i - 1];
    const cold = inTheCold(night, plants);
    const known = inTheCold(before?.night, plants);
    const freezes = night !== undefined && night < 0 && !(before?.night !== undefined && before.night < 0);
    if (cold.some((plant) => !known.includes(plant)) || (cold.length && freezes)) found.push({ kind: 'cold', on, at: evening(on), degrees: night!, plants: cold });
    if (plants.length && high >= TOO_HOT && !(before && before.high >= TOO_HOT)) found.push({ kind: 'heat', on, at: evening(addDays(on, -1)), degrees: high, plants });
  });
  return found.filter(({ at }) => at.getTime() > now.getTime() + 60_000);
}
