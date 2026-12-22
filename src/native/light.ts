// One light measurement, from the camera question to the answer. On the iPhone the
// numbers come from plugins/stackd-flora; in a browser from the simulator.
import { Capacitor, registerPlugin, type PermissionState, type PluginListenerHandle } from '@capacitor/core';
import { follow, type LightSample, type Reading } from '../engine/light.ts';
import { LightSimulator } from './lightSimulator.ts';

export interface LightMeterPlugin {
  requestPermissions(): Promise<{ camera: PermissionState }>;
  start(): Promise<{ model: string }>;
  stop(): Promise<void>;
  addListener(event: 'sample', heard: (sample: LightSample) => void): Promise<PluginListenerHandle>;
}

const LightMeter = registerPlugin<LightMeterPlugin>('LightMeter', { web: () => new LightSimulator() });

export const isSimulated = !Capacitor.isNativePlatform();

/** Why there is no reading: not allowed, no camera, or a camera that says nothing. */
export type LightFault = 'refused' | 'noCamera' | 'silent';
export class LightError extends Error {
  readonly fault: LightFault;
  constructor(fault: LightFault) {
    super(`Light meter: ${fault}`);
    this.fault = fault;
  }
}

export type Step = { name: 'countdown'; left: number } | { name: 'settling' | 'reading' };

const COUNTDOWN = 3;
const TICK = 100;
const SILENT_AFTER = 3_000;

function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const cancel = () => {
      clearTimeout(timer);
      reject(signal.reason);
    };
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', cancel);
      resolve();
    }, ms);
    if (signal.aborted) cancel();
    else signal.addEventListener('abort', cancel, { once: true });
  });
}

/**
 * Counts down so you can step back, then reads the light. The camera is on from the
 * start of the countdown, so it has settled by the time it counts, and it is always
 * turned off at the end. Throws a LightError, or the signal's reason when cancelled.
 */
export async function measure(
  onStep: (step: Step) => void,
  signal: AbortSignal,
): Promise<Reading & { model: string }> {
  const { camera } = await LightMeter.requestPermissions();
  if (camera !== 'granted') throw new LightError('refused');
  signal.throwIfAborted();

  let samples: LightSample[] = [];
  const listener = await LightMeter.addListener('sample', (sample) => samples.push(sample));
  try {
    const { model } = await LightMeter.start().catch(() => {
      throw new LightError('noCamera');
    });
    for (let left = COUNTDOWN; left > 0; left--) {
      onStep({ name: 'countdown', left });
      await wait(1_000, signal);
    }

    samples = []; // whatever it saw while you were still stepping back
    let heard = 0;
    for (let quiet = 0; quiet < SILENT_AFTER; quiet += TICK) {
      const now = follow(samples);
      if (now.phase === 'done') return { ...now.reading, model };
      onStep({ name: now.phase });
      await wait(TICK, signal);
      if (samples.length > heard) quiet = 0;
      heard = samples.length;
    }
    throw new LightError('silent');
  } finally {
    await listener.remove();
    await LightMeter.stop();
  }
}
