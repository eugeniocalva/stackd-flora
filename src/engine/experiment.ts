// The FL-0 experiment: phone readings next to a lux meter, and what they prove.
import { BANDS, bandOf, type Band } from './light.ts';

export interface Entry {
  /** ISO time, which is also what tells two readings apart. */
  at: string;
  spot: string;
  /** What the lux meter showed. */
  meter: number;
  /** What the phone worked out before any adjustment. */
  lux: number;
  spread: number;
  steady: boolean;
  /** Such as "iPhone17,1". Each model needs its own comparison. */
  model: string;
  aperture: number;
  exposure: number;
  iso: number;
  offset: number;
  brightness?: number;
  luma?: number;
}

/** What docs/flora-poc-plan.md asks for before we trust the camera. */
export const GOAL = { readings: 30, spots: 3, tolerance: 0.25, share: 0.9 };

/**
 * What to multiply the phone's number by to get the lux meter's. The middle ratio,
 * not the average, so one mistyped value cannot bend all the others.
 */
export function factorOf(entries: Entry[]): number {
  if (!entries.length) return 1;
  const ratios = entries.map((entry) => entry.meter / entry.lux).sort((a, b) => a - b);
  const half = ratios.length / 2;
  return (ratios[Math.floor(half)] + ratios[Math.ceil(half) - 1]) / 2;
}

export interface Judged {
  entry: Entry;
  /** The phone's number, adjusted with every reading except this one. */
  phone: number;
  /** 0.1 when the phone says 10% more than the lux meter. */
  error: number;
  /** Within the tolerance, or at least in the right band. */
  good: boolean;
}

export interface Judgement {
  judged: Judged[];
  good: number;
  spots: number;
  perBand: Record<Band, number>;
  verdict: 'collecting' | 'go' | 'fallBack';
}

/**
 * Scores each reading with a factor worked out from the *other* readings.
 * Otherwise a reading would help to adjust itself and look better than it is.
 */
export function judge(entries: Entry[]): Judgement {
  const judged = entries.map((entry) => {
    const phone = entry.lux * factorOf(entries.filter((other) => other !== entry));
    const error = phone / entry.meter - 1;
    const good = Math.abs(error) <= GOAL.tolerance || bandOf(phone) === bandOf(entry.meter);
    return { entry, phone, error, good };
  });
  const good = judged.filter((one) => one.good).length;
  const spots = new Set(entries.map((entry) => entry.spot.trim().toLowerCase())).size;
  const perBand = Object.fromEntries(
    BANDS.map((band) => [band, entries.filter((entry) => bandOf(entry.meter) === band).length]),
  ) as Record<Band, number>;
  const enough = entries.length >= GOAL.readings && spots >= GOAL.spots;
  const passes = good >= GOAL.share * entries.length;
  return { judged, good, spots, perBand, verdict: enough ? (passes ? 'go' : 'fallBack') : 'collecting' };
}

/**
 * Reads what someone types off a lux meter. A comma or dot before exactly three
 * digits separates thousands ("2,400"); otherwise it is a decimal ("87.3").
 */
export function parseLux(text: string): number | null {
  const typed = text.replace(/\s/g, '');
  // Nobody separates thousands after a zero, so "0.500" is half a lux.
  const [, thousands, , rest = ''] = /^([1-9]\d{0,2}([.,])\d{3}(?:\2\d{3})*)([.,]\d+)?$/.exec(typed) ?? [];
  const plain = (thousands ? thousands.replace(/[.,]/g, '') + rest : typed).replace(',', '.');
  const lux = /^\d+(\.\d+)?$/.test(plain) ? Number(plain) : 0;
  return lux > 0 && lux < 200_000 ? lux : null;
}

const COLUMNS = [
  'at', 'spot', 'meter', 'lux', 'spread', 'steady', 'model',
  'aperture', 'exposure', 'iso', 'offset', 'brightness', 'luma',
] as const satisfies (keyof Entry)[];

/** The log as a table for a spreadsheet: one reading per line, all raw numbers. */
export function toCsv(entries: Entry[]): string {
  const cell = (value: Entry[(typeof COLUMNS)[number]]) =>
    typeof value === 'string' ? `"${value.replaceAll('"', '""')}"` : String(value ?? '');
  const lines = entries.map((entry) => COLUMNS.map((column) => cell(entry[column])).join(','));
  return [COLUMNS.join(','), ...lines].join('\n');
}
