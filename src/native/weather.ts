// Apple's weather, for the place you choose. On the iPhone it comes from plugins/stackd-flora;
// in a browser from the simulator. Only that place goes to Apple.
import { registerPlugin } from '@capacitor/core';
import type { Hour } from '../engine/weather.ts';
import { WeatherSimulator } from './weatherSimulator.ts';

export interface Place {
  name: string;
  /** Rounded to about a kilometre. */
  latitude: number;
  longitude: number;
}
/** Apple's mark in its two colours, and its page about where the weather comes from. Apple wants both shown with it. */
export interface Source {
  light: string;
  dark: string;
  legal: string;
}

export interface PlantWeatherPlugin {
  find(options: { text: string }): Promise<{ places: Place[] }>;
  here(): Promise<Place>;
  /** Every hour between two moments, as three lists of the same length. */
  hours(options: { latitude: number; longitude: number; from: number; to: number }): Promise<{ at: number[]; temperature: number[]; rain: number[]; source?: Source }>;
}
const PlantWeather = registerPlugin<PlantWeatherPlugin>('PlantWeather', { web: () => new WeatherSimulator() });

/** Not allowed to know where you are, no connection, or no answer from Apple. */
export type WeatherFault = 'refused' | 'offline' | 'silent';
const FAULTS: Record<string, WeatherFault> = { REFUSED: 'refused', OFFLINE: 'offline' };
export const faultOf = (error: unknown): WeatherFault => FAULTS[(error as { code?: string }).code ?? ''] ?? 'silent';

const near = (degrees: number) => Math.round(degrees * 100) / 100;
const rounded = ({ name, latitude, longitude }: Place): Place => ({ name, latitude: near(latitude), longitude: near(longitude) });

export const findPlaces = async (text: string) => (await PlantWeather.find({ text })).places.map(rounded);
export const placeHere = async () => rounded(await PlantWeather.here());

const DAY = 86_400_000;
/** Apple has hours for ten days ahead. Its weather may not be kept, so the past month comes again every time. */
export async function weatherFor({ latitude, longitude }: Place, now: Date): Promise<{ hours: Hour[]; source?: Source }> {
  const from = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 30).getTime();
  const { at, temperature, rain, source } = await PlantWeather.hours({ latitude, longitude, from, to: now.getTime() + 10 * DAY });
  return { hours: at.map((start, i) => ({ at: start, temperature: temperature[i], rain: rain[i] })), source };
}
