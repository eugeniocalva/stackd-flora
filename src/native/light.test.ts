import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { luxOf } from '../engine/light.ts';
import { LightError, measure, type Step } from './light.ts';
import { LightSimulator, SCENES, simulateSample, simulation, type Scene } from './lightSimulator.ts';

beforeEach(() => {
  vi.useFakeTimers();
  simulation.scene = 'living';
  simulation.fault = 'none';
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

/** Runs a measurement to its end and keeps the steps it went through. */
async function run(cancel = new AbortController()) {
  const steps: Step[] = [];
  const result = measure((step) => steps.push(step), cancel.signal).catch((error: unknown) => error);
  await vi.advanceTimersByTimeAsync(15_000);
  return { steps, result: await result };
}

describe('measure', () => {
  it('counts down, settles, reads, and turns the camera off', async () => {
    const stop = vi.spyOn(LightSimulator.prototype, 'stop');
    const { steps, result } = await run();
    const names = steps.map((step) => (step.name === 'countdown' ? step.left : step.name));
    expect(names.slice(0, 3)).toEqual([3, 2, 1]);
    expect(names.at(-1)).toBe('reading');
    expect(result).toMatchObject({ steady: true, model: 'Simulator' });
    expect(stop).toHaveBeenCalledTimes(1);
  });

  it.each(Object.keys(SCENES) as Scene[])('reads the %s scene low by the paper factor', async (scene) => {
    simulation.scene = scene;
    const { result } = await run();
    const { lux } = result as { lux: number };
    expect(lux * (320 / 250)).toBeGreaterThan(SCENES[scene] * 0.95);
    expect(lux * (320 / 250)).toBeLessThan(SCENES[scene] * 1.05);
  });

  it('ignores the shadow you cast while you step back', async () => {
    simulation.scene = 'hallway';
    setTimeout(() => (simulation.scene = 'east'), 2_950);
    const { result } = await run();
    expect((result as { lux: number }).lux).toBeGreaterThan(5_000);
  });

  it.each(['refused', 'noCamera', 'silent'] as const)('says why when the camera is %s', async (fault) => {
    simulation.fault = fault;
    const { result } = await run();
    expect(result).toBeInstanceOf(LightError);
    expect((result as LightError).fault).toBe(fault);
  });

  it('stops at once when cancelled, and turns the camera off', async () => {
    const stop = vi.spyOn(LightSimulator.prototype, 'stop');
    const cancel = new AbortController();
    setTimeout(() => cancel.abort('left'), 1_500);
    const { steps, result } = await run(cancel);
    expect(result).toBe('left');
    expect(steps).toHaveLength(2); // 3, 2, then gone
    expect(stop).toHaveBeenCalledTimes(1);
  });
});

describe('the simulated phone', () => {
  it('reports exposures a real iPhone could use, in every scene', () => {
    for (const lux of Object.values(SCENES)) {
      const sample = simulateSample(lux, 5_000);
      expect(sample.exposure).toBeGreaterThanOrEqual(1 / 8_000);
      expect(sample.exposure).toBeLessThanOrEqual(1 / 30);
      expect(sample.iso).toBeGreaterThanOrEqual(32);
      expect(sample.iso).toBeLessThanOrEqual(3_200);
    }
  });
  it('gives the same light while the exposure is still settling', () => {
    expect(simulateSample(7_800, 100).adjusting).toBe(true);
    expect(luxOf(simulateSample(7_800, 100))).toBeCloseTo(luxOf(simulateSample(7_800, 5_000)), 0);
  });
});
