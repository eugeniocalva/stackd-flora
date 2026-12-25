import { expect, test } from 'vitest';
import model from '../../public/recognise/names.json';
import taught from '../../public/recognise/taught.json';
import { GUIDES } from './guides.ts';
import { guideSeen, suggestions } from './recognise.ts';

const names = [...model.names, ...taught.names];
const indoor = names.map((_, i) => model.indoor[i] !== '0');

/** What the model would say: these names, and nothing for all others. */
const photo = (said: Record<string, number>) => {
  for (const name of Object.keys(said)) if (!names.includes(name)) throw new Error(`the model does not know ${name}`);
  return Float32Array.from(names, (name) => said[name] ?? 0);
};
const look = (...photos: Record<string, number>[]) => {
  const { sure, plants } = suggestions(names, indoor, photos.map(photo));
  return { sure, plants: plants.map(({ plant }) => plant.name) };
};

test('the model can lead to all guides but the seven it could not be taught', () => {
  const led = new Set(names.map((name) => guideSeen(name)?.id));
  expect(GUIDES.filter(({ id }) => !led.has(id)).map(({ id }) => id).toSorted()).toEqual([
    'anthurium-clarinervium',
    'dracaena-masoniana',
    'goeppertia-ornata',
    'peperomia-polybotrya',
    'peperomia-prostrata',
    'philodendron-birkin',
    'philodendron-xanadu',
  ]);
  for (const name of taught.names) expect(guideSeen(name)?.name).toBe(name);
});

test('a name leads to a guide by its scientific name only', () => {
  expect(guideSeen('Mammillaria elongata')?.id).toBe('mammillaria');
  expect(guideSeen('Dracaena marginata')?.id).toBe('dracaena-reflexa-var-angustifolia'); // an older name
  expect(guideSeen('Geranium sylvaticum')).toBeUndefined(); // not the geranium of the balcony
  expect(guideSeen('Amaryllis belladonna')).toBeUndefined(); // not the amaryllis of the windowsill
});

test('three plants at most, best first, and none that is only noise', () => {
  expect(look({ 'Monstera deliciosa': 0.5, 'Monstera adansonii': 0.3, 'Ficus lyrata': 0.12, 'Ficus elastica': 0.08 })).toEqual({
    sure: false,
    plants: ['Monstera deliciosa', 'Monstera adansonii', 'Ficus lyrata'],
  });
  expect(look({ 'Monstera deliciosa': 0.995, 'Monstera adansonii': 0.005 })).toEqual({ sure: true, plants: ['Monstera deliciosa'] });
});

test('names of the same guide count together', () => {
  expect(look({ 'Pelargonium × hortorum': 0.3, 'Pelargonium zonale': 0.3, 'Ficus lyrata': 0.4 }).plants).toEqual(['Pelargonium × hortorum', 'Ficus lyrata']);
});

test('a tree of the forest has to look far more likely than a houseplant', () => {
  expect(look({ 'Abies alba': 0.6, 'Ficus lyrata': 0.4 }).plants[0]).toBe('Ficus lyrata');
  expect(look({ 'Abies alba': 1 }).plants).toEqual(['Abies alba']);
});

test('it takes no time to speak of', () => {
  const start = performance.now();
  look({ 'Ficus lyrata': 1 });
  expect(performance.now() - start).toBeLessThan(200);
});

test('two photos count the same, so the plant in both wins', () => {
  const { sure, plants } = look({ 'Ficus lyrata': 0.9, 'Monstera deliciosa': 0.1 }, { 'Monstera deliciosa': 0.95, 'Ficus lyrata': 0.05 });
  expect(plants).toEqual(['Monstera deliciosa', 'Ficus lyrata']);
  expect(sure).toBe(false);
});
