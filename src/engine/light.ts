// Turns what the front camera reports into an amount of light. Plain functions:
// no camera and no screen here, so all of it runs in the tests.

/** One look at the camera's automatic exposure, with paper over the lens. */
export interface LightSample {
  /** Milliseconds, on one clock for the whole measurement. */
  at: number;
  /** The lens's f-number. */
  aperture: number;
  /** Seconds. */
  exposure: number;
  iso: number;
  /** Stops the picture is brighter (+) or darker (-) than the camera aims for. */
  offset: number;
  /** The camera is still choosing its exposure. */
  adjusting: boolean;
  /**
   * Two other ways to read the same light, kept for the experiment: the camera's
   * own brightness value (EXIF, in stops) and the picture's average from 0 to 1.
   */
  brightness?: number;
  luma?: number;
}

/**
 * A common textbook value for light meters. The real one depends on the paper and
 * on the iPhone, and comes out of the lux meter comparison (experiment.ts).
 */
const METER_CONSTANT = 250;

export function luxOf({ aperture, exposure, iso, offset }: LightSample): number {
  return ((METER_CONSTANT * aperture ** 2) / (exposure * iso)) * 2 ** offset;
}

/** From dark to bright. Limits: Maryland Extension, see docs/flora-poc-plan.md. */
export const BANDS = ['dark', 'low', 'medium', 'bright', 'direct'] as const;
export type Band = (typeof BANDS)[number];
/** The first and last edge only place the marker; those two bands are open-ended. */
const EDGES = [25, 250, 1_000, 5_000, 10_000, 100_000];

function bandIndex(lux: number): number {
  return EDGES.slice(1, -1).filter((edge) => lux >= edge).length;
}

export function bandOf(lux: number): Band {
  return BANDS[bandIndex(lux)];
}

/** How far into its band a reading sits, 0 to 1. Eyes and plants both work in ratios. */
export function placeInBand(lux: number): number {
  const i = bandIndex(lux);
  const place = Math.log(lux / EDGES[i]) / Math.log(EDGES[i + 1] / EDGES[i]);
  return Math.min(1, Math.max(0, place));
}

export type Fit = 'good' | 'copes' | 'dark' | 'bright';
/** How a plant would do in a light: at its best, alive, or in too little or too much of it. */
export function fitOf({ light, copes }: { light: [Band, Band]; copes: [Band, Band] }, band: Band): Fit {
  const [here, from, to, lowest, highest] = [band, ...light, ...copes].map((one) => BANDS.indexOf(one));
  if (here < Math.min(lowest, from)) return 'dark';
  if (here > Math.max(highest, to)) return 'bright';
  return here >= from && here <= to ? 'good' : 'copes';
}

export interface Reading {
  lux: number;
  /** How much the light moved while measuring: 0.1 is 10%. */
  spread: number;
  /** False when the camera never settled, or the light kept moving. */
  steady: boolean;
  /** The sample in the middle, so the raw numbers and `lux` belong together. */
  sample: LightSample;
}

export type Progress = { phase: 'settling' | 'reading' } | { phase: 'done'; reading: Reading };

const READ_FOR = 2_000;
const GIVE_UP_AFTER = 6_000;
const STEADY_SPREAD = 0.1;

/**
 * Where a measurement stands. It is done after two seconds in a row without the
 * camera adjusting. If that never comes, it takes the last two seconds and says
 * the reading is not steady.
 */
export function follow(samples: LightSample[]): Progress {
  const last = samples.at(-1);
  if (!last) return { phase: 'settling' };

  const calm = samples.slice(samples.findLastIndex((sample) => sample.adjusting) + 1);
  if (calm.length && last.at - calm[0].at >= READ_FOR) {
    return { phase: 'done', reading: summarise(calm, true) };
  }
  if (last.at - samples[0].at >= GIVE_UP_AFTER) {
    const recent = samples.filter((sample) => last.at - sample.at <= READ_FOR);
    return { phase: 'done', reading: summarise(recent, false) };
  }
  return { phase: calm.length ? 'reading' : 'settling' };
}

function summarise(samples: LightSample[], settled: boolean): Reading {
  const byLux = samples
    .map((sample) => ({ sample, lux: luxOf(sample) }))
    .sort((a, b) => a.lux - b.lux);
  const at = (share: number) => byLux[Math.round((byLux.length - 1) * share)];
  const middle = at(0.5);
  const spread = (at(0.9).lux - at(0.1).lux) / middle.lux;
  return { ...middle, spread, steady: settled && spread <= STEADY_SPREAD };
}
