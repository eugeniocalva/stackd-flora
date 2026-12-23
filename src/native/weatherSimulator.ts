// Stands in for Apple's weather when Flora runs in a browser.
import { WebPlugin } from '@capacitor/core';
import type { Place, PlantWeatherPlugin } from './weather.ts';

export const SKIES = ['mild', 'frost', 'heat', 'rain'] as const;
export type Sky = (typeof SKIES)[number];

/** Set by the simulator panel on the Weather page, and by the tests. */
export const pretend: { sky: Sky; fault: 'none' | 'refused' | 'offline' | 'silent' } = { sky: 'mild', fault: 'none' };

const TOWNS: Place[] = [
  { name: 'Milan', latitude: 45.464, longitude: 9.19 },
  { name: 'Bergen', latitude: 60.393, longitude: 5.324 },
  { name: 'Melbourne', latitude: -37.814, longitude: 144.963 },
];
const HOUR = 3_600_000;

/** Coldest at five in the morning, warmest at five in the afternoon. Frost and heat start tomorrow (so tonight ends in frost), and it rained the day before yesterday. */
export function pretendHour(at: number, now: Date, sky: Sky): { temperature: number; rain: number } {
  const start = new Date(at);
  const days = Math.round((new Date(start).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / (24 * HOUR));
  const middle = days < 1 ? 17 : sky === 'frost' ? 2 : sky === 'heat' ? 31 : 17;
  const temperature = middle - 5 * Math.cos(((start.getHours() - 5) * Math.PI) / 12);
  const wet = start.getHours() >= 14 && start.getHours() < 18;
  return { temperature: Math.round(temperature * 10) / 10, rain: sky === 'rain' && wet && (days === -2 || days === 1) ? 6 : 0 };
}

export class WeatherSimulator extends WebPlugin implements PlantWeatherPlugin {
  private check(only?: 'refused') {
    const { fault } = pretend;
    if (fault === 'none' || (only ? fault !== only : fault === 'refused')) return;
    throw Object.assign(new Error('Pretend fault'), { code: fault.toUpperCase() });
  }
  async find({ text }: { text: string }) {
    this.check();
    return { places: TOWNS.filter(({ name }) => name.toLowerCase().startsWith(text.trim().toLowerCase())) };
  }
  async here() {
    this.check('refused');
    this.check();
    return TOWNS[0];
  }
  async hours({ from, to }: { from: number; to: number }) {
    this.check();
    const now = new Date();
    const at = Array.from({ length: Math.ceil((to - from) / HOUR) }, (_, i) => from + i * HOUR);
    const hours = at.map((start) => pretendHour(start, now, pretend.sky));
    return { at, temperature: hours.map(({ temperature }) => temperature), rain: hours.map(({ rain }) => rain) };
  }
}
