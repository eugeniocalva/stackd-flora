// Every word the app shows. Another language is another file of this shape.
import type { Entry } from '../engine/experiment.ts';
import { BANDS, bandOf, type Band, type Fit } from '../engine/light.ts';
import { addDays, dayOf, daysBetween, type Day, type End, type Finding, type Material, type Measured, type Plant, type PotSize, type Spot, type Status } from '../engine/plants.ts';
import type { Danger, DayWeather } from '../engine/weather.ts';
import type { Doing, How, Rescue, Settling, Stage } from '../engine/rescue.ts';
import type { SIGNS, Cause, Clue, Loss, Sign } from '../engine/symptoms.ts';
import type { BackupFault } from '../engine/backup.ts';
import type { Reason } from '../engine/watering.ts';
import type { Filter } from '../library/library.ts';
import type { Care, Effort, Fact, Feed, Guide, Humidity, Pets, Soil, Trouble, Water } from '../library/types.ts';
import type { LightFault } from '../native/light.ts';
import type { Scene } from '../native/lightSimulator.ts';
import type { WeatherFault } from '../native/weather.ts';
import type { Sky } from '../native/weatherSimulator.ts';
import type { LoadFault } from '../store/saving.ts';
import * as troubleWords from './troubles.ts';

const whole = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 0 });
const tenth = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 1 });
const signed = new Intl.NumberFormat('en-GB', { style: 'percent', maximumFractionDigits: 0, signDisplay: 'exceptZero' });
const list = new Intl.ListFormat('en-GB', { type: 'conjunction' });
const day = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
const date = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
const shortDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const dayMonth = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long' });
const weekday = new Intl.DateTimeFormat('en-GB', { weekday: 'long' });
const month = new Intl.DateTimeFormat('en-GB', { month: 'long' });
const monthYear = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' });
const clock = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' });
const shortMoment = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const moment = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/** The phone only estimates, so its numbers show two digits: 1,875 becomes 1,900. */
const estimate = (lux: number) => `${whole.format(Number(lux.toPrecision(2)))} lx`;
const exact = (lux: number) => `${tenth.format(lux)} lx`;
const shutter = (seconds: number) => (seconds < 0.3 ? `1/${whole.format(1 / seconds)} s` : `${tenth.format(seconds)} s`);
const share = (part: number) => `${tenth.format(part * 100)}%`;
const stops = (value: number) => `${value < 0 ? '−' : ''}${Math.abs(value).toFixed(2)} stops`;

/** A day has no time, so it is read as noon: the same day in every time zone. */
const noon = (on: string) => new Date(`${on}T12:00`);

/** −0.4 is still frost, so it does not become 0. */
const degrees = (value: number) => `${Math.floor(value) < 0 ? '−' : ''}${Math.abs(Math.floor(value))}°`;
/** A few names, and how many more there are. */
const firstOf = (names: string[]) => (names.length > 4 ? `${names.slice(0, 3).join(', ')} and ${names.length - 3} more` : list.format(names));
const count = (many: number, what: string) => `${whole.format(many)} ${what}${many === 1 ? '' : 's'}`;
const inDays = (days: number) => (days === 1 ? '1 day' : `${whole.format(days)} days`);
/** "today", "tomorrow", "on Friday", "on 1 January". Anything overdue is for today. */
function when(on: Day, today: Day): string {
  const days = daysBetween(today, on);
  if (days < 1) return 'today';
  return days === 1 ? 'tomorrow' : `on ${(days < 7 ? weekday : dayMonth).format(noon(on))}`;
}
function ago(on: Day, today: Day): string {
  const days = daysBetween(on, today);
  return days < 1 ? 'today' : days === 1 ? 'yesterday' : `${inDays(days)} ago`;
}
/** What the season is called where you live. The tropics have none of these. */
function seasonOf(on: Day, latitude = 0): string | undefined {
  if (Math.abs(latitude) < 23.5) return undefined;
  const quarter = Math.floor((Number(on.slice(5, 7)) % 12) / 3);
  return ['winter', 'spring', 'summer', 'autumn'][latitude > 0 ? quarter : (quarter + 2) % 4];
}
/** For a reading from another season. */
function measureAgain(measured: Day, today: Day, latitude?: number): string {
  const season = seasonOf(today, latitude);
  const then = (measured.slice(0, 4) === today.slice(0, 4) ? month : monthYear).format(noon(measured));
  return `Measured in ${then}. Measure again${season ? ` for ${season}` : ''}.`;
}
const lightWords = (band: Band) => (band === 'dark' ? 'too dark' : band === 'direct' ? 'direct sun' : `${band} light`);
const countPlants = (count: number) => (count === 1 ? '1 plant' : `${whole.format(count)} plants`);
const toCheck = (count: number) => (count === 1 ? '1 plant to check' : `${whole.format(count)} plants to check`);
/** A finger reaches about 6 cm down. */
const thirdOf: Record<PotSize, string> = { small: 'a finger 3 cm', medium: 'a finger 5 cm', large: 'a stick 7 cm', huge: 'a stick 10 cm' };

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

const potSizes: Record<PotSize, string> = { small: 'Up to 10 cm', medium: '11 to 17 cm', large: '18 to 25 cm', huge: 'Over 25 cm' };
const materials: Record<Material, string> = { plastic: 'Plastic', terracotta: 'Terracotta', glazed: 'Glazed', selfWatering: 'Self-watering' };

export type RawNumbers = Pick<Entry, 'lux' | 'spread' | 'aperture' | 'exposure' | 'iso' | 'offset' | 'brightness' | 'luma'>;

export const text = {
  tabs: { name: 'Main', today: 'Today', plants: 'Plants', light: 'Light', library: 'Library', add: 'Add a plant' },
  comesIn: (phase: string) => `Comes in ${phase}`,
  close: 'Close',
  back: 'Back',

  today: {
    date: (now: Date) => day.format(now).replace(',', ''),
    title: (due: number, done: number) => (due ? toCheck(due) : done ? 'All done for today' : 'Nothing to check today'),
    welcome: 'Your plants, day by day',
    soil: 'Check the soil',
    done: 'Done today',
    soon: 'Coming up',
    testing: 'Help test Flora',
    timing: 'Checks at the right time',
    timingNone: 'Answer your first soil check, and Flora starts to count.',
    timingFound: (dry: number, of: number, parched: number) =>
      `Dry soil in ${dry} of ${of} ${of === 1 ? 'check' : 'checks'}, last 14 days${parched ? `. Bone dry: ${parched}` : ''}`,
    timingGood: 'Well timed',
    timingBad: 'Not yet 7 in 10',
    empty: 'No plants at home yet',
    emptyMore: 'Add your first one, and Flora tells you which soil to check each day.',
    add: 'Add a plant',
  },
  check: {
    /** Where it stands and when it got water, to find it and to spot a watering you forgot to note. */
    since: (spot: Spot | undefined, watered: Day | undefined, today: Day) =>
      capital([...(spot ? [spot.name] : []), watered ? `watered ${ago(watered, today)}` : 'first check'].join(', ')),
    ask: (water: Water, { potSize = 'medium', material }: Plant): string => {
      if (material === 'selfWatering' && water !== 'soak') return 'Look at its water tank. Is it empty?';
      const questions: Record<Water, string> = {
        wet: 'Look at its saucer. Is the water gone?',
        moist: 'Touch the soil. Does the top feel dry?',
        surface: 'Push a finger 2 cm in. Is it dry?',
        third: `Push ${thirdOf[potSize]} in. Is it dry?`,
        dry: 'Push a stick down to the bottom. Does it come out dry?',
        soak: 'Look at its leaves. Are they starting to curl in?',
      };
      return questions[water];
    },
    answers: (water: Water, { material }: Plant): [string, string] => {
      if (water === 'soak') return ['Yes, I soaked it', 'Not yet'];
      return water === 'wet' || material === 'selfWatering' ? ['Yes, I refilled it', 'Not yet'] : ['Dry, I watered it', 'Still moist'];
    },
    parched: 'It was bone dry',
    otherDay: 'On another day',
    noted: (found: Finding, on: Day, today: Day) => `${found === 'moist' ? 'Still moist' : 'Watered'}. Next check ${when(on, today)}.`,
    undo: 'Undo',

    next: 'Next check',
    day: (on: Day, today: Day) => capital(when(on, today).replace(/^on /, '')),
    dayAndSpot: (on: Day, today: Day, spot?: Spot) => [capital(when(on, today).replace(/^on /, '')), ...(spot ? [spot.name] : [])].join(', '),
    coldOk: (value: number) => `You said it can stay out down to ${degrees(value)}.`,
    coldAgain: 'Warn me earlier again',
    every: (days: number) => (days === 1 ? 'About every day' : `About every ${inDays(days)}`),
    now: 'Check it now',
    change: (days: number) => (days < 0 ? `−${-days}` : `+${days}`),
    days: inDays,
    why: (reason: Reason, { potSize, material }: Plant, kind: string | undefined, since: Day, light: Band | undefined): string => {
      const reasons: Record<Reason, string> = {
        usual: kind ? `${kind}, in the light it likes` : 'Most houseplants',
        light: light === 'dark' ? 'A dark spot' : `${capital(lightWords(light ?? 'medium'))} where it stands`,
        season: `${month.format(noon(since))}, short days`,
        air: 'Heated rooms, dry air',
        potSize: potSize === 'small' ? 'A small pot dries faster' : 'A large pot stays moist longer',
        material: material === 'terracotta' ? 'Terracotta dries faster' : 'Its water tank lasts longer',
        limit: 'Flora does not guess longer than this',
        learned: 'Learned from your checks',
        heat: 'Hot days',
        rain: 'Rain',
      };
      return reasons[reason];
    },
    /** Why the day is not simply the last watering and the wait. */
    note: ({ watered, moist, on, wait }: { watered?: Day; moist?: Day; on: Day; wait: { days: number } }): string | undefined => {
      if (!watered) return moist ? 'Flora looks more often until it knows when you watered it.' : 'Flora does not know yet when you watered it, so look today.';
      return moist && on > addDays(watered, wait.days) ? `Still moist on ${dayMonth.format(noon(moist))}, so look again two days later.` : undefined;
    },

    history: 'Watering',
    found: { dry: 'Watered, it was dry', parched: 'Watered, it was bone dry', unseen: 'Watered without checking', moist: 'Still moist' } satisfies Record<Finding, string>,
    dated: (on: Day) => date.format(noon(on)),
    all: (count: number) => `Show all ${whole.format(count)}`,
    addTitle: 'Watered on another day',
    editTitle: 'Edit check',
    what: 'What did you find?',
    options: [
      ['dry', 'Dry, I watered it'],
      ['parched', 'Bone dry, I watered it'],
      ['unseen', 'I watered it without checking'],
      ['moist', 'Still moist, no water'],
    ] satisfies [Finding, string][],
    when: 'When?',
    remove: 'Delete this check',
    removeAsk: { title: 'Delete this check?', more: 'Flora then works out the next one without it. You cannot undo this.', yes: 'Delete', no: 'Keep it' },
  },
  reminder: {
    title: 'Daily reminder',
    offer: 'Shall Flora remind you?',
    offerMore: 'Once a day at 09:00, and only when there is something to check.',
    yes: 'Remind me',
    no: 'Not now',
    state: ({ on, at, allowed }: { on?: boolean; at: string; allowed: string }) => (!on ? 'Off' : allowed === 'granted' ? `On, at ${at}` : 'Not allowed in iPhone Settings'),
    more: 'Once a day, and only when there is something to check.',
    switch: 'Remind me',
    sides: [['on', 'On'], ['off', 'Off']] as const,
    at: 'At',
    next: (on: Day, at: string, plants: string[], today: Day) => `Next one ${when(on, today)} at ${at}: ${firstOf(plants)}.`,
    refused: ['Notifications are off for Flora', 'Open iPhone Settings, search for Flora and turn on Notifications.'] as const,
    done: 'Done',
    /** What the iPhone shows. It reads a % as the start of a code, so that becomes another sign that looks the same. */
    shown: toCheck,
    names: (plants: string[]) => firstOf(plants).replaceAll('%', '\uff05'),
  },
  plants: {
    title: 'Your plants',
    show: 'Which plants',
    lists: { home: 'At home', wishlist: 'Wishlist', ordered: 'Ordered', past: 'Past' } satisfies Record<Status, string>,
    count: (name: string, count: number) => (count ? `${name} ${whole.format(count)}` : name),
    add: 'Add a plant',
    empty: ['No plants yet', 'Add your first one. All it takes is a name, a spot and a pot.'] as const,
    none: {
      home: ['No plants at home', 'The plants you have are listed here by spot.'],
      wishlist: ['Your wishlist is empty', 'Keep the plants you would like to have here.'],
      ordered: ['Nothing on its way', 'Plants you ordered wait here until they arrive.'],
      past: ['No past plants', 'Plants that died, or that you gave away or sold, stay here with their photos.'],
    } satisfies Record<Status, [string, string]>,
    noSpot: 'No spot yet',
    emptySpot: 'No plants here',
    editSpot: (name: string) => `Edit the spot ${name}`,
    cannotOpen: {
      unreadable: ['Flora cannot open your plants', 'Nothing was deleted. Try again, or restart your iPhone. If neither helps, restore a backup.'],
      newer: ['Your plants need a newer Flora', 'A newer version saved them. Update Flora to see them again.'],
    } satisfies Record<LoadFault, [string, string]>,
    retry: 'Try again',
  },

  myPlant: {
    edit: 'Edit',
    /** Written the way growers do: a cultivar stands in single quotes. */
    cultivar: (name: string) => `‘${name.replace(/^['‘’"“”]+|['‘’"“”]+$/g, '')}’`,
    standing: ({ status, end }: Plant) => {
      if (status === 'wishlist') return 'On your wishlist';
      if (status !== 'past' || !end) return 'Ordered';
      const left: Record<End, string> = { died: 'Died', given: 'Given away', sold: 'Sold', other: 'Gone' };
      return `${left[end.why]} on ${date.format(noon(end.on))}${end.cause ? `, ${troubleWords.losses[end.cause].toLowerCase()}` : ''}`;
    },
    spot: ({ name, outdoors }: Spot) => (outdoors ? `${name}, outdoors` : name),
    pot: ({ potSize, material }: Plant) => {
      if (!material) return `${potSizes[potSize!]} pot`;
      return potSize ? `${materials[material]}, ${potSizes[potSize].toLowerCase()}` : `${materials[material]} pot`;
    },
    have: 'I have it now',
    ordered: 'I ordered it',
    arrived: 'It has arrived',
    again: 'I have it again',
    gone: 'I no longer have it',

    photos: 'Photos',
    addPhoto: 'Add',
    care: 'Care',
    lightHere: (lux: number, place: string) => `${text.light.bandLong[bandOf(lux)]} in ${place}`,
    lightOld: measureAgain,
    measure: 'Measure its light',
    seeLight: 'See the light there',
    guide: 'Full care guide',
    noCare: 'No care tips yet',
    noCareMore: 'Choose its kind of plant, and Flora shows how to look after it.',
    choose: 'Choose its kind',
    notes: 'Notes',
    collector: 'Collector details',
    collectorFacts: ({ gotOn, seller, price, cuttings }: Plant): [string, string][] => [
      ...(gotOn ? [['Got it on', date.format(noon(gotOn))] as [string, string]] : []),
      ...(seller ? [['Seller', seller] as [string, string]] : []),
      ...(price ? [['Price', price] as [string, string]] : []),
      ...(cuttings ? [['Cuttings taken', whole.format(cuttings)] as [string, string]] : []),
    ],
  },

  photo: {
    title: 'Photo',
    add: 'Add a photo',
    opening: 'Opening…',
    unreadable: ['Flora cannot open this photo', 'Choose another one, or take a new one.'] as const,
    day: (on: string) => shortDate.format(noon(on)),
    of: (name: string, on: string) => `${name} on ${date.format(noon(on))}`,
    taken: 'Taken on',
    makeMain: 'Use as the main photo',
    isMain: 'This is the main photo.',
    remove: 'Delete this photo',
    gone: 'This photo is no longer on your iPhone.',
    goneShort: 'Missing',
    removeAsk: { title: 'Delete this photo?', more: 'You cannot undo this.', yes: 'Delete', no: 'Keep it' },
    done: 'Done',
  },

  form: {
    add: 'Add a plant',
    edit: 'Edit plant',
    kind: 'Kind of plant',
    cancel: 'Cancel',
    save: 'Save',
    notSaved: ['Flora could not save this', 'Your iPhone may be full. Free some space, then try again.'] as const,

    byHand: 'Not listed? Add it by hand',
    change: 'Change',
    find: 'Find it in the library',
    name: 'Name',
    nameMissing: 'Give it a name first, for example: Monstera',
    species: 'Scientific name',
    speciesHelp: 'Only if you know it. The first word is enough for care tips.',
    have: 'Do you have it?',

    why: 'What happened?',
    ends: { died: 'It died', given: 'Gave it away', sold: 'Sold it', other: 'Something else' } satisfies Record<End, string>,
    when: 'When?',
    cause: 'What was the likely cause?',
    isNew: 'Is it new?',
    isNewYes: [['new', 'It just came home']] as const,

    spot: 'Spot',
    newSpot: 'New spot',
    spotName: 'Name of the spot',
    spotHelp: 'For example: kitchen, south window',
    spotIdeas: [
      { name: 'Living room', outdoors: false },
      { name: 'Kitchen', outdoors: false },
      { name: 'Bedroom', outdoors: false },
      { name: 'Bathroom', outdoors: false },
      { name: 'Balcony', outdoors: true },
    ],
    where: 'Indoors or outdoors?',
    sides: [['in', 'Indoors'], ['out', 'Outdoors']] as const,
    outdoorsHelp: 'A balcony, a terrace or a window sill outside.',
    rain: (name?: string) => (name ? `${name}: does rain reach the pots?` : 'Does rain reach the pots?'),
    rainSides: [['yes', 'Yes'], ['no', 'No, it is covered']] as const,
    editSpot: 'Edit spot',
    spotMissing: ['The spot needs a name', 'For example: kitchen, south window.'] as const,
    spotTaken: (name: string) => [`You already have a spot called ${name}`, 'Give this one another name.'] as const,
    removeSpot: 'Delete this spot',
    removeSpotAsk: (name: string, plants: number, readings: number) => ({
      title: `Delete ${name}?`,
      more: [
        ...(plants ? [plants === 1 ? 'Its plant stays, without a spot.' : `Its ${whole.format(plants)} plants stay, without a spot.`] : []),
        ...(readings ? [`Its ${count(readings, 'light reading')} ${readings === 1 ? 'goes' : 'go'} too, and you cannot undo this.`] : []),
      ].join(' '),
      yes: 'Delete',
      no: 'Keep it',
    }),

    potSize: 'Pot size, across the top',
    sizes: potSizes,
    material: 'Pot material',
    materials,
    photo: 'Photo',
    removePhoto: 'Remove',
    notes: 'Notes',

    collector: 'Collector details',
    cultivar: 'Cultivar',
    cultivarHelp: 'For example: Thai Constellation',
    gotOn: 'Got it on',
    seller: 'Seller',
    price: 'Price',
    cuttings: 'Cuttings taken',

    remove: 'Delete this plant',
    removeAsk: (name: string) => ({
      title: `Delete ${name}?`,
      more: 'Its photos and notes go too, and you cannot undo this. To remember it, choose Past instead.',
      yes: 'Delete',
      no: 'Keep it',
    }),
    discard: { title: 'Leave without saving?', more: 'What you changed here will be lost.', yes: 'Leave', no: 'Keep editing' },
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
    byHand: 'Add it by hand',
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

    add: 'Add to your plants',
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

  recognise: {
    button: 'Recognise by photo',
    title: 'What plant is this?',
    yours: (at: number, of: number) => (of === 1 ? 'Your photo' : `Your photo ${at} of ${of}`),
    looking: (photos: number) => (photos === 1 ? 'Looking at your photo…' : 'Looking at your photos…'),
    sure: 'Most likely',
    unsure: (plants: number) => (plants === 1 ? 'Not sure. Perhaps this one' : 'Not sure. Perhaps one of these'),
    others: 'Or perhaps',
    noCare: 'Flora has no care for this plant',
    noCareMore: 'Flora knows its name, but not how to care for it or whether it is safe for pets. You can still add it and keep its photos and notes.',
    compare: 'Compare the pictures before you choose: the care and the advice about pets only fit the right plant.',
    limits: 'Flora names a plant whatever the photo shows, and it does not tell varieties apart.',
    another: 'Add another photo',
    anotherWhy: 'A second photo of the same plant helps, for example of one leaf or of the whole plant. Your photos stay on this iPhone.',
    none: 'None of these',
    byName: 'Search by name',
    failed: ['Flora could not look at this photo', 'Try again, or search for the plant by name.'] as const,
    unable: ['Flora cannot recognise plants on this iPhone', 'Lockdown Mode may switch this off. Search for the plant by name instead.'] as const,
    retry: 'Try again',
    kept: 'Your photo goes with the plant you choose here.',
  },
  credits: {
    title: 'Photos and sources',
    more: 'Every care fact comes from one of these. We wrote the guides ourselves.',
    facts: 'Care facts',
    names: 'Plant names',
    wikidata: 'Free to use, CC0',
    recognise: 'Recognising plants',
    recogniseMore: 'It runs on your iPhone, and your photos stay there.',
    model: 'The plant model, by brunopaiva15, CC BY 4.0. Changed: Flora taught it eleven more plants.',
    examples: 'Who took the photos it learned those plants from, on iNaturalist and Wikimedia Commons',
    examplesName: 'Example photos',
    engine: 'The engine that runs the model, by Google, Apache 2.0',
    photos: 'Photos',
    photosMore: 'Cropped and made smaller for the app. Each keeps its own licence.',
    licences: 'Licences of the photos',
    software: 'Software and fonts',
    legal: 'Texts of the licences',
  },

  troubles: troubleWords,
  card: {
    title: 'Share a card',
    shows: 'It shows the name, the kind of plant and your own photo. Not where it stands, what it cost or your notes.',
    share: 'Share',
    close: 'Close',
    file: 'Flora card.jpg',
    failed: ['Flora could not make the card', 'Close this and try again.'] as const,
    sharePlant: 'Share a card',
    shareList: 'Share my wishlist',
    list: 'My plant wishlist',
    of: (name: string) => `Card of ${name}`,
    more: (count: number) => `and ${whole.format(count)} more`,
    since: (on: Day) => `At home since ${monthYear.format(noon(on))}`,
    by: 'Stack\u2019d Flora',
  },
  backup: {
    title: 'Backup',
    why: 'Your plants are only on this iPhone. One file keeps them safe, with all photos and light readings.',
    never: 'No backup yet',
    last: (on: Day, today: Day) => `Last one ${ago(on, today)}`,
    save: 'Save',
    holds: (plants: number, photos: number) => `${count(plants, 'plant')}, ${count(photos, 'photo')}`,
    saveNow: 'Save a backup',
    open: 'Choose where it goes, such as Files. It is not locked, so anyone who has the file can read your notes and see your photos.',
    saving: 'Saving…',
    photo: (at: number, of: number) => `Saving photo ${whole.format(at)} of ${whole.format(of)}…`,
    saved: 'Backup saved',
    savedWithout: (missing: number) => `Backup saved, but ${count(missing, 'photo')} could not be read.`,
    notSaved: ['Flora could not save the backup', 'Your iPhone may be full. Free some space, then try again.'] as const,
    restore: 'Restore',
    restoreMore: 'Puts back everything from a backup, and replaces what is in Flora now.',
    choose: 'Choose a backup',
    not: 'Set the daily reminder and the place for the weather again afterwards.',
    checking: 'Checking the backup…',
    ask: (on: Day, plants: number, photos: number, here: number) => ({
      title: `Restore the backup of ${date.format(noon(on))}?`,
      more: `It holds ${count(plants, 'plant')} and ${count(photos, 'photo')}. ${here ? `The ${count(here, 'plant')} in Flora now will be replaced. You cannot undo this.` : ''}`.trim(),
      yes: 'Restore',
      no: 'Cancel',
    }),
    restoring: 'Restoring…',
    restored: (plants: number) => `${count(plants, 'plant')} restored`,
    lost: 'Restore a backup',
    askLost: (on: Day, plants: number, photos: number) => ({
      title: `Restore the backup of ${date.format(noon(on))}?`,
      more: `It holds ${count(plants, 'plant')} and ${count(photos, 'photo')}. It takes the place of the plants that Flora cannot open. You cannot undo this.`,
      yes: 'Restore',
      no: 'Cancel',
    }),
    notRestored: ['Flora could not restore the backup', 'Nothing has changed. Your iPhone may be full: free some space, then try again.'] as const,
    faults: {
      other: ['This is not a backup of Flora', 'Choose a file whose name starts with “Flora backup”.'],
      newer: ['This backup needs a newer Flora', 'Update Flora, then try again. Nothing has changed.'],
      broken: ['This backup is damaged', 'A part is missing or was changed, so Flora left everything as it is. Try another copy.'],
    } satisfies Record<BackupFault, [string, string]>,
  },
  health: {
    title: 'How it is doing',
    doing: { help: 'Needs help', watch: 'Getting better' } satisfies Record<Doing, string>,
    short: (now: Doing, cause: Cause) => `${text.health.doing[now]}: ${troubleWords.causes[cause].name.toLowerCase()}`,
    wrong: 'Something is wrong',
    wrongMore: 'Say what you see, and Flora finds the likely cause.',

    visits: 'How are they doing?',
    ask: 'How is it doing now?',
    how: { better: 'Better', same: 'The same', worse: 'Worse' } satisfies Record<How, string>,
    noted: { better: 'Better. Keep going.', same: 'No change yet.', worse: 'Worse. Look at its plan again.' } satisfies Record<How, string>,
    stage: ({ since, moved }: Settling, today: Day) => (moved ? `${inDays(daysBetween(since, today))} since it moved or got a new pot` : `${inDays(daysBetween(since, today))} at home`),
    tips: {
      3: 'A few falling leaves are normal now. Do not feed it yet, and keep it away from your other plants if it is new.',
      7: 'Look under its leaves for insects, webs and white fluff.',
      14: 'New falling leaves should be fewer by now. Is its soil neither soggy nor bone dry?',
      30: 'It has had a month. Without insects, a new plant can now join the others.',
    } satisfies Record<Stage, string>,
    fine: 'It looks fine',
    fineNoted: 'It looks fine.',

    question: (name: string) => `What is wrong with ${name}?`,
    choose: 'Choose everything you see.',
    groups: { leaves: 'On its leaves', growth: 'On its stems', guests: 'Sitting on it, also under the leaves' } satisfies Record<keyof typeof SIGNS, string>,
    soil: 'How does the soil feel, a finger deep?',
    find: 'Find the cause',
    likely: 'Most likely',
    maybe: 'It may be',
    unsure: 'What you see fits more than one cause. Start with the first.',
    feelSoil: 'Feel the soil and choose how it is: too much and too little water look alike.',
    nothing: 'No clear cause',
    nothingMore: 'Look closer, also under the leaves and at the roots, or look again in a few days.',
    lookUnder: 'Look under the leaves too: insects also make leaves yellow.',
    because: (signs: Sign[], clues: Clue[]) => [`You see: ${list.format(signs.map((sign) => troubleWords.signs[sign].toLowerCase()))}.`, ...clues.map((clue) => troubleWords.clues[clue])].join(' '),
    replaces: (name: string) => `A new plan takes the place of the one for “${name}”.`,
    judgement: 'How much each sign counts is our own judgement. A plant can also have two troubles at once.',

    plan: 'Rescue plan',
    start: 'Start the rescue plan',
    done: 'Done',
    lastLook: (how: How, on: Day, today: Day) => `${text.health.how[how]} ${ago(on, today)}.`,
    next: (on: Day, today: Day) => `Look again ${when(on, today)}.`,
    lookNow: 'Look at it now',
    stuck: 'It is not getting better, so the cause may be another one.',
    again: 'Check what is wrong again',
    mending: 'Better twice in a row. Has it recovered?',
    recovered: 'It recovered',
    died: 'It died',
    stop: 'Stop this plan',
    ended: { recovered: 'It recovered. The plan is over.', stopped: 'The plan is stopped.' },
    over: (how: NonNullable<Rescue['end']>['how'], from: Day, to: Day) => `${{ recovered: 'Recovered', lost: 'Did not make it', stopped: 'Stopped' }[how]}, ${shortDate.formatRange(noon(from), noon(to))}`,

    pattern: ({ cause, count, of }: { cause: Loss; count: number; of: number }) => `${count} of the ${of} that died: ${troubleWords.losses[cause].toLowerCase()}`,
    advice: {
      wet: 'Water only when the soil check says dry, and empty the saucers.',
      dry: 'Switch on the daily reminder, so no check is forgotten.',
      light: 'Measure a spot first, and see who would live there.',
      cold: 'Switch on the weather warnings for your plants outside.',
      pests: 'Keep new plants away from the others for a month.',
      disease: 'Water the soil and not the leaves, and give plants room.',
    } satisfies Record<Loss, string>,
  },
  weather: {
    name: 'Weather',
    why: 'For plants on a balcony or a terrace. Flora warns you of cold nights and heat, and counts the rain.',
    offer: 'Cold nights, heat and rain',
    offerMore: 'Say where you live, and Flora watches the weather for your plants outside.',
    now: ({ high, night }: DayWeather) => `Up to ${degrees(high)} today${night === undefined ? '' : `, ${degrees(night)} tonight`}`,
    loading: 'Asking Apple for the weather…',
    none: 'No forecast yet',

    title: ({ kind, on, degrees: value }: Danger, today: Day) =>
      `${degrees(value)} ${kind === 'heat' ? (on === today ? 'today' : 'tomorrow') : on < today ? 'this night' : on === today ? 'tonight' : 'tomorrow night'}`,
    todo: {
      cold: 'Too cold outside for these plants. Bring them in, or cover them.',
      heat: 'Look at your pots outside in the morning, and give them shade in the afternoon.',
    } satisfies Record<Danger['kind'], string>,
    above: (plant: Plant) => (plant.coldOk === undefined ? 'Outside now' : `You said down to ${degrees(plant.coldOk)} is fine`),
    allow: (plants: number) => (plants === 1 ? 'It can stay out' : 'Some can stay out'),
    allowed: (names: string[], value: number) => `${list.format(names)} can stay out down to ${degrees(value)}.`,
    which: 'Which can stay out?',
    whichMore: (value: number) => `Flora then only warns you about them when a night gets colder than ${degrees(value)}.`,

    town: 'Town',
    townHelp: 'Where your plants stand. For example: Milan',
    find: 'Find',
    here: 'Use my location',
    searching: 'Searching…',
    notFound: 'No town found. Check the spelling, or add the country.',
    privacy: 'Only the place goes to Apple, rounded to about a kilometre. Your plants stay on your iPhone.',
    change: 'Change place',
    forget: 'Remove this place',
    day: (on: Day, today: Day) => capital(when(on, today).replace(/^on /, '')),
    details: ({ high, night, rain, coming }: DayWeather) =>
      [`Up to ${degrees(high)}`, ...(night === undefined ? [] : [`night ${degrees(night)}`]), ...(rain + coming >= 1 ? [`${whole.format(rain + coming)} mm of rain`] : [])].join(', '),
    tooCold: 'Too cold',
    old: (on: Day, today: Day) => `This forecast is from ${ago(on, today)}. Flora only gets a new one while it is open.`,

    warnings: 'Warnings',
    warn: 'Warn me the evening before',
    warnMore: 'At 18:00, from the last forecast. If you have not opened Flora for days, a warning can be wrong or missing.',
    rain: 'Rain',
    rainMore: 'Rain that reaches a pot puts off its next check. A shower under 5 mm does not count.',
    noSpot: 'You have no spot outdoors yet. Edit a spot to say that it is outside.',

    sources: 'Data sources',
    changed: 'Changed by Flora',
    pretend: 'Pretend weather',
    retry: 'Try again',
    faults: {
      refused: ['Flora may not see your location', 'Type your town instead, or allow it in iPhone Settings under Flora.'],
      offline: ['No connection', 'Flora needs the internet for the weather. Everything else works without it.'],
      silent: ['No answer from Apple', 'The weather service did not answer. Try again in a while.'],
    } satisfies Record<WeatherFault, [string, string]>,

    /** What the iPhone shows. */
    shown: ({ kind, degrees: value }: Danger) => (kind === 'cold' ? `${degrees(value)} tonight` : `${degrees(value)} tomorrow`),
    shownMore: ({ kind, plants }: Danger) => {
      const names = text.reminder.names(plants.map(({ name }) => name));
      return kind === 'cold' ? `Too cold outside for ${names}.` : `Water in the morning if the soil is dry, and give shade: ${names}.`;
    },

    simulator: {
      more: 'A browser gets no weather from Apple, so choose a pretend sky.',
      sky: 'Pretend sky',
      skies: { mild: 'Mild days', frost: 'Frost from tonight', heat: 'Heat from tomorrow', rain: 'Rain two days ago' } satisfies Record<Sky, string>,
      faults: { refused: 'Location not allowed', offline: 'No connection', silent: 'No answer from Apple' } satisfies Record<WeatherFault, string>,
    },
  },
  /** The Light tab and the light of a spot. */
  measure: {
    title: 'Light',
    why: 'Measure where a plant stands, or where you would like one.',
    steps: [
      'Lay the phone flat, screen up, where the plant stands or would stand.',
      'Cover the front camera with one sheet of white printer paper. Leave the button free.',
      'Tap the button and step back, so you cast no shadow. The phone buzzes when it is done.',
    ],
    sun: {
      low: 'The sun is low now. A reading around midday tells you more.',
      down: 'It is dark outside. Measure by day, or the spot will seem darker than it is.',
    },
    sunThen: {
      low: 'The sun was low. A reading around midday tells you more.',
      down: 'It was dark outside, so by day this spot is brighter than this.',
    },
    again: 'Measure again',
    yourSpots: 'Your spots',
    spotMeta: (reading: Measured | undefined, old: boolean, count: number, today: Day, latitude?: number) =>
      !reading ? `Not measured yet. ${capital(countPlants(count))}.` : old ? measureAgain(dayOf(new Date(reading.at)), today, latitude) : `${estimate(reading.lux)}, ${lightWords(bandOf(reading.lux))}. ${capital(countPlants(count))}.`,

    reading: 'Light reading',
    newReading: 'What would live here?',
    taken: (at: string) => `An estimate, taken at ${clock.format(new Date(at))} with paper over the front camera.`,
    trust: {
      none: 'It has not been compared with a lux meter yet, so take it as a rough guide.',
      collecting: 'It is adjusted to your lux meter, but there are too few comparisons to be sure.',
      go: 'It is adjusted to your lux meter.',
      fallBack: 'In your comparison this camera was too far off, so do not rely on it.',
    },
    where: 'Where was this?',
    whereMissing: ['Which spot was it?', 'Choose one of your spots, or give a new one a name.'] as const,
    save: 'Save reading',
    tryAgain: 'Try again',

    side: ({ outdoors }: Spot) => (outdoors ? 'Outdoors' : 'Indoors'),
    light: 'Light',
    none: 'Not measured yet',
    noneMore: 'Then Flora knows how fast the soil dries here, and which plants would do well.',
    measuredOn: (on: Day) => `Measured on ${dayMonth.format(noon(on))}`,
    old: measureAgain,

    here: 'Plants here',
    would: 'Who would live here',
    ideas: 'Plants to get for this light',
    nobody: 'Too dark for any plant',
    nobodyMore: 'Try a place closer to a window.',
    lightOnly: 'This compares the light only, not cold or heat.',
    withNights: (night: number) => `This compares the light and the coldest night of the coming week, ${degrees(night)}.`,
    fits: { good: 'Good', copes: 'Copes', dark: 'Too dark', bright: 'Too bright', cold: 'Too cold now' } satisfies Record<Fit | 'cold', string>,
    notKnown: 'Not known',
    standing: ({ status }: Plant, spot: Spot | undefined) =>
      status === 'wishlist' ? 'On your wishlist' : status === 'ordered' ? 'Ordered' : spot ? `Now in ${spot.name}` : 'At home, without a spot',

    readingOf: (lux: number) => `${estimate(lux)}, ${lightWords(bandOf(lux))}`,
    at: (at: string) => shortMoment.format(new Date(at)),
    removeOf: (at: string) => `Delete the reading of ${shortMoment.format(new Date(at))}`,
    removeAsk: (at: string) => ({
      title: 'Delete this reading?',
      more: `It was taken on ${shortMoment.format(new Date(at))}.`,
      yes: 'Delete',
      no: 'Keep it',
    }),
  },
  light: {
    title: 'Compare with a lux meter',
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
