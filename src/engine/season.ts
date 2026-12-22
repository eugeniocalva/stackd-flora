// How short the days are, and whether rooms are heated. Both come from the phone's time
// zone, so nobody has to say where they live. The place you choose for the weather (FL-5)
// will be more exact.
import zones from './latitudes.txt?raw';
import type { Day } from './plants.ts';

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

/** Whether homes are heated: November to March in the north, May to September in the south, and never near the equator. */
export function isHeated(latitude: number, on: Day): boolean {
  const month = Number(on.slice(5, 7));
  return Math.abs(latitude) >= 35 && (latitude > 0 ? month >= 11 || month <= 3 : month >= 5 && month <= 9);
}
