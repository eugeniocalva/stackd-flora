// How short the days are, and whether rooms are heated. Both come from the phone's time
// zone, so nobody has to say where they live. The place you choose for the weather (FL-5)
// will be more exact.
import zones from './latitudes.txt?raw';
import { dayOf, daysBetween, type Day } from './plants.ts';

/** Degrees north (or south, below zero) of a time zone's main town. Unknown for "UTC" and the like. */
export function latitudeOf(zone: string): number | undefined {
  const line = zones.split('\n').find((one) => one.split(' ').includes(zone, 1));
  return line === undefined ? undefined : Number.parseInt(line, 10);
}

const RADIANS = Math.PI / 180;

/** Hours from sunrise to sunset. */
export function dayLength(latitude: number, on: Day): number {
  const daysSinceWinter = (Date.parse(on) - Date.parse(`${on.slice(0, 4)}-01-01`)) / 86_400_000 + 11;
  const tilt = -23.44 * Math.cos((2 * Math.PI * daysSinceWinter) / 365.25) * RADIANS;
  const north = latitude * RADIANS;
  // The sun is up while any of it shows, and the air bends its light a little: 0.83 degrees in all.
  const half = (Math.sin(-0.83 * RADIANS) - Math.sin(north) * Math.sin(tilt)) / (Math.cos(north) * Math.cos(tilt));
  return (24 / Math.PI) * Math.acos(Math.min(1, Math.max(-1, half)));
}

/**
 * Whether light measured on one day still says something about another. A window gets other light
 * when the days are three hours longer or shorter, which in most of Europe is every season. After
 * a year it is worth another look anywhere.
 */
export function sameSeason(a: Day, b: Day, latitude: number | undefined): boolean {
  const days = Math.abs(daysBetween(a, b));
  if (latitude === undefined) return days <= 90;
  return days <= 365 && Math.abs(dayLength(latitude, a) - dayLength(latitude, b)) < 3;
}

/**
 * Where the sun is: high enough for a reading that says something, low, or down. The clock and the
 * latitude are all we have, so within a time zone this can be an hour off. It is only advice.
 */
export function sunAt(now: Date, latitude = 0): 'high' | 'low' | 'down' {
  const year = now.getFullYear();
  const winter = Math.max(new Date(year, 0, 1).getTimezoneOffset(), new Date(year, 6, 1).getTimezoneOffset());
  const noon = 12 + (winter - now.getTimezoneOffset()) / 60; // summer time moves it to one o'clock
  const away = Math.abs(now.getHours() + now.getMinutes() / 60 - noon) / dayLength(latitude, dayOf(now));
  return away < 0.3 ? 'high' : away < 0.5 ? 'low' : 'down';
}

/** Whether homes are heated: November to March in the north, May to September in the south, and never near the equator. */
export function isHeated(latitude: number, on: Day): boolean {
  const month = Number(on.slice(5, 7));
  return Math.abs(latitude) >= 35 && (latitude > 0 ? month >= 11 || month <= 3 : month >= 5 && month <= 9);
}
