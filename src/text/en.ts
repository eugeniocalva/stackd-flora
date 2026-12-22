// Every word the app shows. Another language is another file of this shape.
import type { Entry } from '../engine/experiment.ts';
import type { Band } from '../engine/light.ts';
import type { LightFault } from '../native/light.ts';
import type { Scene } from '../native/lightSimulator.ts';

const whole = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 0 });
const tenth = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 1 });
const signed = new Intl.NumberFormat('en-GB', { style: 'percent', maximumFractionDigits: 0, signDisplay: 'exceptZero' });
const day = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
const moment = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/** The phone only estimates, so its numbers show two digits: 1,875 becomes 1,900. */
const estimate = (lux: number) => `${whole.format(Number(lux.toPrecision(2)))} lx`;
const exact = (lux: number) => `${tenth.format(lux)} lx`;
const shutter = (seconds: number) => (seconds < 0.3 ? `1/${whole.format(1 / seconds)} s` : `${tenth.format(seconds)} s`);
const share = (part: number) => `${tenth.format(part * 100)}%`;
const stops = (value: number) => `${value < 0 ? '−' : ''}${Math.abs(value).toFixed(2)} stops`;

export type RawNumbers = Pick<Entry, 'lux' | 'spread' | 'aperture' | 'exposure' | 'iso' | 'offset' | 'brightness' | 'luma'>;

export const text = {
  tabs: { name: 'Main', today: 'Today', plants: 'Plants', light: 'Light', library: 'Library', add: 'Add a plant' },
  comesIn: (phase: string) => `Comes in ${phase}`,
  close: 'Close',

  today: {
    date: (now: Date) => day.format(now).replace(',', ''),
    title: { collecting: 'One thing to test', done: 'The test is done' },
    test: 'Compare the light meter',
    soil: 'Soil checks',
    empty: 'No plants to check yet',
    emptyMore: 'Each day Flora will list the plants to look at and ask if their soil is dry.',
  },
  plants: {
    title: 'Your plants',
    empty: 'No plants yet',
    emptyMore: 'A plant needs a name, a spot and a pot. Photos and care history come with it.',
  },
  library: {
    title: 'Plant library',
    empty: 'Nothing to search yet',
    emptyMore: 'It will hold about 150 care guides and 35,000 plant names, and work without internet.',
  },
  add: {
    title: 'Add a plant',
    more: 'Adding plants comes in FL-2. The light meter is ready to test now.',
    go: 'Test the light meter',
  },

  light: {
    eyebrow: 'FL-0 experiment',
    title: 'Light meter',
    why: 'Can your iPhone measure light? Thirty readings next to a lux meter will tell.',
    how: 'How to measure',
    steps: [
      'Lay the phone flat, screen up, where a plant would stand. Put the lux meter beside it.',
      'Cover the front camera with one sheet of white printer paper. Leave the button free.',
      'Tap Measure and step back, so you cast no shadow.',
      'When the phone buzzes, read the lux meter and type what it shows.',
    ],
    spot: 'Which spot?',
    spotHelp: 'For example: kitchen, south window',
    spotMissing: 'Give the spot a name first, for example: kitchen, south window',
    measure: 'Measure light',
    bands: { dark: 'Too dark', low: 'Low', medium: 'Medium', bright: 'Bright', direct: 'Direct' } satisfies Record<Band, string>,
    bandLong: {
      dark: 'Too dark for plants',
      low: 'Low light',
      medium: 'Medium light',
      bright: 'Bright light',
      direct: 'Direct sun',
    } satisfies Record<Band, string>,
    estimate,

    measuring: 'Measuring light',
    starting: 'Starting the camera',
    stepBack: 'Step back',
    settling: 'Finding the light',
    reading: 'Reading the light',
    cancel: 'Cancel',

    notAdjusted: (spot: string) => `An estimate at ${spot}. Not adjusted to your lux meter yet.`,
    adjusted: (spot: string, count: number) =>
      `An estimate at ${spot}, adjusted with ${count} lux meter ${count === 1 ? 'reading' : 'readings'}.`,
    unsteady: 'The light kept changing. Measure again if you can.',
    meter: 'What does the lux meter show?',
    meterUnit: 'lx',
    meterMissing: 'Type the number on the lux meter, for example 2400',
    save: 'Save',
    discard: 'Throw this reading away',

    soFar: 'So far',
    count: (done: number, goal: number) => `${done} of ${goal} readings`,
    spots: (done: number, goal: number) => `${Math.min(done, goal)} of ${goal} spots`,
    score: (good: number, all: number) =>
      `${good} of ${all} good: within 25% of the lux meter, or in the right light band. The goal is 9 in 10.`,
    fillBands: 'Try to get readings in every band, from a dark corner to direct sun.',
    go: 'The camera is accurate enough',
    goMore: 'Share the log, and guided light readings can be built on it.',
    fallBack: 'The camera is not accurate enough',
    fallBackMore: 'Share the log. Flora can use window direction and distance instead.',
    readings: 'Readings',
    meterValue: (lux: number) => `Lux meter ${exact(lux)}`,
    phoneValue: (lux: number) => `Phone ${estimate(lux)}`,
    error: (part: number) => signed.format(part).replace('-', '−'),
    good: 'Good',
    bad: 'Too far off',
    remove: 'Delete this reading',
    share: 'Share the log',
    shareTitle: 'Flora light readings',
    copied: 'The log is on your clipboard.',

    raw: 'Raw numbers',
    rawRows: (raw: RawNumbers): [string, string][] => [
      ['Before adjusting', exact(raw.lux)],
      ['Aperture', `f/${tenth.format(raw.aperture)}`],
      ['Exposure time', shutter(raw.exposure)],
      ['ISO', whole.format(raw.iso)],
      ['Off target by', stops(raw.offset)],
      ['Camera brightness', raw.brightness === undefined ? 'Not given' : stops(raw.brightness)],
      ['Picture average', raw.luma === undefined ? 'Not given' : share(raw.luma)],
      ['Moved while reading', share(raw.spread)],
    ],
    taken: (iso: string) => `Measured on ${moment.format(new Date(iso))}`,

    faults: {
      refused: ['The camera is not allowed', 'Open iPhone Settings, search for Flora and turn on Camera.'],
      noCamera: ['The camera did not start', 'Close other apps that use the camera, then measure again.'],
      silent: ['The camera sent nothing', 'Measure again. If it keeps happening, close Flora and open it again.'],
    } satisfies Record<LightFault, [string, string]>,
  },

  simulator: {
    title: 'Browser simulator',
    more: 'A browser cannot measure light, so choose a pretend place.',
    place: 'Pretend place',
    scenes: {
      hallway: 'Hallway without a window',
      north: 'North window',
      living: 'Living room, cloudy',
      east: 'East window sill',
      sun: 'Balcony in the sun',
    } satisfies Record<Scene, string>,
    faults: {
      refused: 'Camera not allowed',
      noCamera: 'Camera does not start',
      silent: 'Camera sends nothing',
    } satisfies Record<LightFault, string>,
    problems: 'Problems',
    meter: (lux: number) => `A lux meter would show ${exact(lux)} here.`,
  },
};
