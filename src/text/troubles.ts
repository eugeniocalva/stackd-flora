// What the symptom check and the rescue plans say. The steps follow the university pages in SOURCES,
// in our own words. A step is saved by its name, so a name may not change its meaning.
import type { Cause, Clue, Loss, Sign, Soil } from '../engine/symptoms.ts';

export const signs: Record<Sign, string> = {
  yellow: 'Yellow leaves',
  limp: 'Hanging, limp leaves',
  drop: 'Falling leaves',
  tips: 'Brown tips or edges',
  spots: 'Spots',
  pale: 'Bleached patches',
  black: 'Black leaves or shoots',
  holes: 'Holes, chewed edges',
  leggy: 'Long, thin stems',
  soft: 'Soft stem or a bad smell',
  webs: 'Tiny pale dots or fine webs',
  cotton: 'White, cottony fluff',
  bumps: 'Brown bumps that do not move',
  crowd: 'Small insects on new growth',
  whiteFlies: 'Tiny white flies',
  blackFlies: 'Tiny black flies',
  streaks: 'Silvery patches, black specks',
  powder: 'White powder',
  fuzz: 'Grey fuzz',
};

export const soils: Record<Soil, string> = { wet: 'Wet', moist: 'Moist', dry: 'Dry' };

export const clues: Record<Clue, string> = {
  wetSoil: 'The soil is wet.',
  drySoil: 'The soil is dry.',
  tooDark: 'Its spot is too dark for it.',
  tooBright: 'Its spot is too bright for it.',
  coldNight: 'A night last week was too cold for it.',
  moved: 'It came home, moved or got another pot in the past month.',
  heated: 'Heating dries the air.',
  likesHumid: 'It likes humid air.',
  late: 'Its soil check is overdue.',
  watch: 'This kind of plant often gets it.',
};

export const losses: Record<Loss, string> = {
  wet: 'Too much water',
  dry: 'Too little water',
  light: 'The wrong light',
  cold: 'Cold',
  pests: 'Pests',
  disease: 'A disease',
};

const apart = 'Move it away from your other plants.';
const rinse = 'Rinse it under the shower, above all under the leaves.';
const soap = 'Spray it with insecticidal soap, also under the leaves. Follow the label.';
const air = 'Give it more room, so air can move between the leaves.';
const soilOnly = 'Water the soil, not the leaves.';

interface Words {
  name: string;
  more: string;
  steps: Record<string, string>;
}
export const causes: Record<Cause, Words> = {
  wet: {
    name: 'Too much water',
    more: 'Its roots get no air and may be rotting. It then hangs its leaves as if it were thirsty, and more water makes it worse.',
    steps: {
      stop: 'Do not water it until the soil check says dry. Empty its saucer.',
      roots: 'Slide it out of its pot and look at the roots. Healthy ones are light and firm.',
      cut: 'Cut off dark, soft roots with clean scissors.',
      repot: 'If you cut any, give it fresh potting mix and a pot with holes in the bottom.',
      cutting: 'If few roots are left, root a healthy cutting in fresh mix.',
    },
  },
  dry: {
    name: 'Too little water',
    more: 'Its soil dried out further than it can take.',
    steps: {
      soak: 'Water it until it runs out of the bottom.',
      again: 'If the soil has shrunk away from the pot, water it a few more times.',
      saucer: 'Pour away what is left in the saucer.',
      tell: 'Tell Flora it was bone dry, so it asks sooner next time.',
    },
  },
  dark: {
    name: 'Too little light',
    more: 'It stretches towards the light, and its new growth is thin.',
    steps: {
      measure: 'Measure the light where it stands.',
      move: 'Move it closer to a window, or give it a plant lamp.',
      feed: 'Feed it less until it grows well again.',
    },
  },
  sun: {
    name: 'Too much sun',
    more: 'Strong sun bleaches or burns leaves that are not used to it.',
    steps: {
      move: 'Move it out of the direct sun.',
      slowly: 'If you want it brighter later, get it used to the sun little by little.',
      watch: 'Look at the new leaves: bleached patches do not turn green again.',
    },
  },
  cold: {
    name: 'Cold',
    more: 'Leaves turn dark after a cold night or a cold draught.',
    steps: {
      warm: 'Move it somewhere warmer, away from cold glass and draughts.',
      wait: 'Wait a week: damage can still show.',
      cut: 'Then cut off what is black.',
    },
  },
  new: {
    name: 'Getting used to its new place',
    more: 'A plant that moved often drops some leaves, mostly when it gets less light than before. That is normal.',
    steps: {
      stay: 'Leave it where it is, unless the spot is too dark for it.',
      water: 'Water it only when the soil check says dry.',
      feed: 'Feed it half as much as usual, or not at all.',
    },
  },
  air: {
    name: 'Dry air',
    more: 'The tips dry out first, mostly in winter with the heating on.',
    steps: {
      away: 'Move it away from radiators and warm air.',
      group: 'Put your plants close together.',
      pebbles: 'Set it on a tray of pebbles and water, with the pot above the water.',
    },
  },
  salts: {
    name: 'Too much fertiliser',
    more: 'Leftover salts in the soil burn the roots, and that shows at the tips. A white crust on the soil or pot is a sign.',
    steps: {
      stop: 'Stop feeding it for now.',
      flush: 'Run clear water through the soil three times, each time as much as the pot holds. Let it drain.',
      repot: 'In a small pot, give it fresh potting mix instead.',
    },
  },
  mites: {
    name: 'Spider mites',
    more: 'Tiny pests under the leaves. They suck sap and spin fine webs.',
    steps: { apart, rinse, soap, again: 'Treat it again after 10 days: the eggs survive the first time.' },
  },
  mealybugs: {
    name: 'Mealybugs',
    more: 'Slow insects under white, waxy fluff, mostly where the leaves meet the stem.',
    steps: { apart, swab: 'Dab each one with a cotton bud dipped in rubbing alcohol.', soap, again: 'Look into every leaf joint once a week.' },
  },
  scale: {
    name: 'Scale insects',
    more: 'Insects under a hard shell that stay in one place. They leave the leaves sticky.',
    steps: { apart, wipe: 'Wipe them off with a soft brush or cloth and mild soapy water.', soap, again: 'Do it again after three weeks.' },
  },
  aphids: {
    name: 'Aphids',
    more: 'Small, soft insects in groups on buds and new leaves.',
    steps: { apart, rinse, swab: 'Wipe off the rest with a cotton bud dipped in rubbing alcohol.', again: 'Look again in a week.' },
  },
  whiteflies: {
    name: 'Whiteflies',
    more: 'They fly up when you touch the plant. Their young sit under the leaves.',
    steps: { apart, rinse, soap, again: 'Do it again every week until they are gone.' },
  },
  gnats: {
    name: 'Fungus gnats',
    more: 'Their larvae live in damp soil and can harm fine roots.',
    steps: { dry: 'Let the soil dry out more before you water it.', saucer: 'Empty its saucer after watering.', apart },
  },
  thrips: {
    name: 'Thrips',
    more: 'Slender insects you can hardly see. They scrape the leaves and leave silvery patches.',
    steps: { apart, rinse, soap, again: 'Look again in a week.' },
  },
  slugs: {
    name: 'Slugs or other chewers',
    more: 'They mostly come in with a plant that stood outside. Slugs leave a silvery trail.',
    steps: { pick: 'Look under the leaves and the pot, and pick them off.', repot: 'If they hide in the soil, give it fresh potting mix.' },
  },
  spots: {
    name: 'Leaf spots',
    more: 'A fungus or bacteria on wet leaves. Water drops or sun can leave spots too.',
    steps: { cut: 'Cut off the spotted leaves.', soilOnly, air },
  },
  mildew: {
    name: 'Mildew',
    more: 'A fungus that lies on the leaves like flour.',
    steps: { cut: 'Take off the white leaves.', air, spray: 'If it comes back, use a mildew spray made for houseplants.' },
  },
  mould: {
    name: 'Grey mould',
    more: 'It starts on old flowers and leaves, in still, damp air.',
    steps: { cut: 'Take off the grey leaves and all faded flowers.', soilOnly, air },
  },
};

export const SOURCES = [
  ['University of Maryland', 'Diagnose Indoor Plant Problems', 'https://extension.umd.edu/resource/diagnose-indoor-plant-problems'],
  ['University of Maryland', 'Overwatered Indoor Plants', 'https://extension.umd.edu/resource/overwatered-indoor-plants'],
  ['University of Maryland', 'Fertilizer Toxicity', 'https://extension.umd.edu/resource/fertilizer-toxicity-or-high-soluble-salts-indoor-plants'],
  ['University of Wisconsin', 'Root Rots on Houseplants', 'https://pddc.wisc.edu/?p=24941'],
  ['University of Kentucky', 'Houseplant Insect Control', 'https://entomology.mgcafe.uky.edu/ef406'],
  ['University of Illinois', 'Houseplant Troubleshooting', 'https://extension.illinois.edu/houseplants/troubleshooting'],
  ['University of Missouri', 'Houseplant Acclimatization', 'https://ipm.missouri.edu/meg/2016/11/Houseplant_Acclimatization'],
] as const;
