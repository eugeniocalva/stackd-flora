// Every word the app shows. Another language is another file of this shape.
import type { Entry } from '../engine/experiment.ts';
import { BANDS, type Band } from '../engine/light.ts';
import type { Filter } from '../library/library.ts';
import type { Care, Effort, Fact, Feed, Guide, Humidity, Pets, Soil, Trouble, Water } from '../library/types.ts';
import type { LightFault } from '../native/light.ts';
import type { Scene } from '../native/lightSimulator.ts';

const whole = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 0 });
const tenth = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 1 });
const signed = new Intl.NumberFormat('en-GB', { style: 'percent', maximumFractionDigits: 0, signDisplay: 'exceptZero' });
const list = new Intl.ListFormat('en-GB', { type: 'conjunction' });
const day = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
const moment = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/** The phone only estimates, so its numbers show two digits: 1,875 becomes 1,900. */
const estimate = (lux: number) => `${whole.format(Number(lux.toPrecision(2)))} lx`;
const exact = (lux: number) => `${tenth.format(lux)} lx`;
const shutter = (seconds: number) => (seconds < 0.3 ? `1/${whole.format(1 / seconds)} s` : `${tenth.format(seconds)} s`);
const share = (part: number) => `${tenth.format(part * 100)}%`;
const stops = (value: number) => `${value < 0 ? '−' : ''}${Math.abs(value).toFixed(2)} stops`;

const capital = (words: string) => words[0].toUpperCase() + words.slice(1);

/** "medium to bright light", "direct sun", "bright light to direct sun" */
function lightRange(from: number, to: number): string {
  const end = BANDS[to] === 'direct' ? 'direct sun' : `${BANDS[to]} light`;
  if (from === to) return end;
  return BANDS[to] === 'direct' ? `${BANDS[from]} light to ${end}` : `${BANDS[from]} to ${end}`;
}

const troubles: Record<Trouble, string> = {
  mealybugs: 'mealybugs',
  mites: 'spider mites',
  scale: 'scale insects',
  aphids: 'aphids',
  thrips: 'thrips',
  whiteflies: 'whiteflies',
  gnats: 'fungus gnats',
  slugs: 'slugs and snails',
  rot: 'root rot',
  spots: 'leaf spots',
  mildew: 'mildew',
  mould: 'grey mould',
  rust: 'rust',
};

export type RawNumbers = Pick<Entry, 'lux' | 'spread' | 'aperture' | 'exposure' | 'iso' | 'offset' | 'brightness' | 'luma'>;

export const text = {
  tabs: { name: 'Main', today: 'Today', plants: 'Plants', light: 'Light', library: 'Library', add: 'Add a plant' },
  comesIn: (phase: string) => `Comes in ${phase}`,
  close: 'Close',
  back: 'Back',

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
    holds: (names: number, guides: number) => `${whole.format(Math.floor(names / 1000) * 1000)} plant names, ${guides} full care guides`,
    found: (guides: number, names: number) =>
      `${guides || 'No'} care ${guides === 1 ? 'guide' : 'guides'}${names ? ` and ${whole.format(names)} more ${names === 1 ? 'name' : 'names'}` : ''}`,
    search: 'Search plants',
    example: 'Everyday or scientific name',
    clear: 'Clear the search',
    filters: { low: 'Low light', pets: 'Safe for pets', tough: 'Hard to kill' } satisfies Record<Filter, string>,
    guides: 'Full care guides',
    names: 'More plant names',
    namesMore: 'We have no guide for these, so their care is based on their genus.',
    more: 'Show more names',
    noMatch: (query: string) => `No plant called “${query}”`,
    noMatchMore: 'Try its scientific name, or only the first letters.',
    didYouMean: 'Did you mean',
    noFit: 'No care guide fits',
    noFitMore: 'Turn off a filter or change the search.',
    onlyGuides: 'Filters only look at the full care guides.',
    credits: 'Photos and sources',
  },

  care: {
    photo: (common: string) => `Photo of ${common}`,
    also: (names: string[]) => `Also called ${list.format(names)}`,
    effort: { easy: 'Easy', some: 'Needs some care', fussy: 'Fussy' } satisfies Record<Effort, string>,
    outdoors: 'Also for a balcony',

    light: 'Light',
    lightBest: ({ light, copes }: Pick<Care, 'light' | 'copes'>) => {
      const [from, to, lowest, highest] = [...light, ...copes].map((band) => BANDS.indexOf(band));
      const others = [...(lowest < from ? [lightRange(lowest, from - 1)] : []), ...(highest > to ? [lightRange(to + 1, highest)] : [])];
      return `${capital(lightRange(from, to))} is best.${others.length ? ` It also copes with ${list.format(others).replace(/ light and (\w+ light)$/, ' and $1')}.` : ''}`;
    },
    water: 'Water',
    waterWhen: {
      wet: 'Keep it standing in a little water',
      moist: 'Keep the soil lightly moist, never soggy',
      surface: 'When the top 2 cm of soil are dry',
      third: 'When the top third of the soil is dry',
      dry: 'When the soil has dried out completely',
      soak: 'Soak it or rinse it, then shake it dry',
    } satisfies Record<Water, string>,
    humidity: 'Air',
    humidityNeeds: {
      high: 'Likes humid air, 50% or more',
      normal: 'Normal room air is fine',
      dry: 'Copes with dry air',
    } satisfies Record<Humidity, string>,
    lowest: 'Temperature',
    lowestAbove: (celsius: number) =>
      celsius > 0 ? `Keep it above ${celsius} °C` : celsius === 0 ? 'Keep it free of frost' : `Can stay outside down to −${-celsius} °C`,
    feed: 'Feeding',
    feedWhen: {
      often: 'Every week or two while it grows, diluted',
      monthly: 'About once a month while it grows',
      little: 'A few times a year at most',
      none: 'Never feed it',
    } satisfies Record<Feed, string>,
    soil: 'Soil',
    soilKind: {
      potting: 'Ordinary potting mix that drains well',
      rich: 'Rich potting mix that stays moist',
      airy: 'Loose, airy mix, with bark or perlite',
      gritty: 'Cactus mix, or potting mix with sand or perlite',
      orchid: 'Orchid bark, not potting soil',
      bog: 'Peat moss with sand or perlite, without fertiliser',
      none: 'No soil at all',
    } satisfies Record<Soil, string>,
    watch: 'Watch out for',
    watchFor: (found: Trouble[]) => capital(list.format(found.map((trouble) => troubles[trouble]))),

    pets: {
      toxic: ['Toxic to cats and dogs', 'Keep it out of their reach.'],
      disputed: ['Maybe toxic to cats and dogs', 'Keep it out of their reach to be sure.'],
      spiny: ['Its spines can hurt pets', 'Keep it out of their reach.'],
      safe: ['Safe for cats and dogs', 'It can still upset a stomach if they eat a lot of it.'],
      unknown: ['Not known if it is safe for pets', 'We found no university or vet source, so keep it out of their reach.'],
    } satisfies Record<Pets, [string, string]>,
    petsOfGenus: {
      toxic: ['Treat it as toxic to pets', 'Plants of its genus are toxic to cats and dogs.'],
      safe: ['Its genus is safe for pets', 'It can still upset a stomach if they eat a lot of it.'],
    } satisfies Partial<Record<Pets, [string, string]>>,

    byGenus: 'Care based on its genus',
    byGenusMore: (genus: string, like?: Guide) =>
      like
        ? `This plant has no guide of its own. Below is the care of a close relative, ${like.common}.`
        : `This plant has no guide of its own. Below is the care that suits most plants of the genus ${genus}.`,
    relatives: 'Guides of its relatives',

    sources: 'Where this comes from',
    backs: (facts: Fact[]) => {
      const names: Record<Fact, string> = {
        light: 'light',
        water: 'water',
        humidity: 'air',
        lowest: 'temperature',
        feed: 'feeding',
        soil: 'soil',
        pets: 'pets',
        watch: 'problems',
      };
      return capital(list.format(facts.map((fact) => names[fact])));
    },
    judgement: 'How easy it is to keep is our own judgement.',
    photoCredit: 'Photo',
    mistake: 'Report a mistake',
    mistakeAbout: (name: string) => `Flora: a mistake about ${name}`,
  },

  credits: {
    title: 'Photos and sources',
    more: 'Every care fact comes from one of these. We wrote the guides ourselves.',
    facts: 'Care facts',
    names: 'Plant names',
    wikidata: 'Free to use, CC0',
    photos: 'Photos',
    photosMore: 'Cropped and made smaller for the app. Each keeps its own licence.',
    licences: 'Licences of the photos',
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
