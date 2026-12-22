// Stands in for the iPhone's camera when Flora runs in a browser. It copies how a
// phone behaves: the exposure takes a moment to settle, the numbers wobble a
// little, and the paper makes every reading low by the same factor.
import { WebPlugin } from '@capacitor/core';
import type { LightSample } from '../engine/light.ts';
import type { LightMeterPlugin } from './light.ts';

/** What a lux meter would show in each place. */
export const SCENES = { hallway: 120, north: 700, living: 2_400, east: 7_800, sun: 42_000 };
export type Scene = keyof typeof SCENES;

/** Set by the simulator panel on the Light screen, and by the tests. */
export const simulation: { scene: Scene; fault: 'none' | 'refused' | 'noCamera' | 'silent' } = {
  scene: 'living',
  fault: 'none',
};

/** The paper and lens of our pretend phone; the app starts out assuming 250. */
const TRUE_CONSTANT = 320;
const APERTURE = 1.9;
const between = (low: number, value: number, high: number) => Math.min(high, Math.max(low, value));

/** What the camera reports `since` ms after it was turned on. */
export function simulateSample(lux: number, since: number, wobble = 0): LightSample {
  // Starts exposed for a dim room (300 lux) and homes in on the real light.
  const error = Math.log2(lux / 300) * Math.exp(-since / 350);
  const needed = ((TRUE_CONSTANT * APERTURE ** 2) / (lux * (1 + wobble))) * 2 ** error;
  const exposure = between(1 / 8_000, needed / 32, 1 / 30);
  const iso = between(32, needed / exposure, 3_200);
  const offset = error + Math.log2((exposure * iso) / needed);
  return {
    at: since,
    aperture: APERTURE,
    exposure,
    iso,
    offset,
    adjusting: Math.abs(error) > 0.05,
    brightness: Math.log2(APERTURE ** 2 / exposure / (iso / 3.125)) + offset,
    luma: between(0, 0.46 * 2 ** offset, 1),
  };
}

export class LightSimulator extends WebPlugin implements LightMeterPlugin {
  private timer?: ReturnType<typeof setInterval>;

  async requestPermissions() {
    return { camera: simulation.fault === 'refused' ? ('denied' as const) : ('granted' as const) };
  }

  async start() {
    if (simulation.fault === 'noCamera') throw new Error('The front camera is not available.');
    const began = performance.now();
    this.timer = setInterval(() => {
      if (simulation.fault === 'silent') return;
      const wobble = (Math.random() - 0.5) * 0.03;
      this.notifyListeners('sample', simulateSample(SCENES[simulation.scene], performance.now() - began, wobble));
    }, 100);
    return { model: 'Simulator' };
  }

  async stop() {
    clearInterval(this.timer);
  }
}
