import { describe, expect, test } from 'vitest';
import { GENERA } from './genera.ts';
import { GUIDES } from './guides.ts';
import { FILTERS } from './library.ts';
import { allNames, findGuides, findNames, NAME_COUNT, plain, readNames, suggest } from './search.ts';

const ids = (query: string) => findGuides(query).map((guide) => guide.id);
const names = allNames();

describe('finding a guide', () => {
  test('by everyday name, ignoring capitals, accents and apostrophes', () => {
    for (const query of ['Devil’s ivy', "devil's ivy", 'DEVILS IVY', '  devils   ívy ']) expect(ids(query), query).toEqual(['epipremnum-aureum']);
  });
  test('by scientific name, in any order, from the first letters', () => {
    expect(ids('monstera deli')).toEqual(['monstera-deliciosa']);
    expect(ids('deli monst')).toEqual(['monstera-deliciosa']);
  });
  test('by its older name', () => {
    for (const [old, id] of [
      ['Sansevieria trifasciata', 'dracaena-trifasciata'],
      ['Calathea orbifolia', 'goeppertia-orbifolia'],
      ['Saintpaulia', 'streptocarpus-ionanthus'],
      ['Schefflera arboricola', 'heptapleurum-arboricola'],
      ['Rosmarinus', 'salvia-rosmarinus'],
      ['Senecio rowleyanus', 'curio-rowleyanus'],
    ])
      expect(ids(old), old).toContain(id);
  });
  test('by the name it is filed under, which is the one botanists use now', () => {
    for (const { id } of GUIDES) expect(ids(id.replaceAll('-', ' ')), id).toContain(id);
  });
  test('by the name on the label of a popular kind', () => {
    for (const [label, id] of [
      ['Neon pothos', 'epipremnum-aureum'],
      ['Thai constellation', 'monstera-deliciosa'],
      ['Hindu rope', 'hoya-carnosa'],
      ['Philodendron Brasil', 'philodendron-hederaceum'],
      ['Zebra cactus', 'haworthiopsis-attenuata'],
    ])
      expect(ids(label), label).toContain(id);
  });
  test('by the x of a hybrid, typed as a letter', () => {
    expect(ids('Pelargonium x hortorum')).toEqual(['pelargonium-x-hortorum']);
    expect(ids('Pelargonium × hortorum')).toEqual(['pelargonium-x-hortorum']);
    expect(ids('xanadu')).toEqual(['philodendron-xanadu']);
  });
  test('by the plural', () => {
    expect(ids('air plants')).toContain('tillandsia-ionantha');
    expect(ids('snake plants')).toEqual(ids('snake plant'));
    expect(ids('orchids')).toEqual(ids('orchid'));
  });
  test('only by the start of a word', () => {
    expect(ids('onstera')).toEqual([]);
  });
  test('everyday names that start with the query come first, and no query lists all from A to Z', () => {
    expect(ids('snake')[0]).toBe('dracaena-trifasciata');
    const all = findGuides('');
    expect(all).toHaveLength(150);
    expect(all.map((guide) => guide.common)).toEqual(all.map((guide) => guide.common).toSorted((a, b) => a.localeCompare(b, 'en')));
  });
});

describe('names without a guide', () => {
  test('the count on screen is the real one', () => {
    expect(names).toHaveLength(NAME_COUNT);
    expect(new Set(names.map((entry) => entry.name)).size).toBe(NAME_COUNT);
  });
  test('each has a genus with care, and none already has a guide', () => {
    const guides = new Set(GUIDES.map((guide) => plain(guide.name)));
    for (const { genus, name } of names) {
      if (!GENERA[genus]) throw new Error(`${name} has no care`);
      if (guides.has(plain(name))) throw new Error(`${name} has a guide`);
    }
  });
  test('none is a leftover from the data they come from', () => {
    expect(names.filter(({ name }) => /[\d_/:"]|\bsp\.|\bcv\./.test(name))).toEqual([]);
    expect(names.filter(({ common }) => common !== undefined && !/^[A-ZÀ-Þ].{2,}/.test(common))).toEqual([]);
  });
  test('found by scientific and everyday name', () => {
    expect(findNames('philodendron glor').map((entry) => entry.name)).toContain('Philodendron gloriosum');
    expect(findNames('octopus tree').map((entry) => entry.name)).toContain('Heptapleurum actinophyllum');
    for (const query of ['peppermint', 'mentha x piperita']) expect(findNames(query)[0].name, query).toBe('Mentha ×piperita');
    expect(findNames('adiantum x hybridum').map((entry) => entry.name)).toEqual(['Adiantum ×hybridum']);
    expect(findNames('')).toEqual([]);
  });
  test('Song of India is a plant of its own, not the dragon tree', () => {
    expect(ids('song of india')).toEqual([]);
    expect(findNames('song of india').map((entry) => entry.name)).toEqual(['Dracaena reflexa']);
  });
  test('those with an everyday name come first', () => {
    const named = findNames('philodendron').map((entry) => entry.common !== undefined);
    expect(named).toContain(true);
    expect(named).toEqual(named.toSorted((a, b) => Number(b) - Number(a)));
  });
  test('reads hybrids and second names', () => {
    expect(readNames('Mentha\t×piperita=Peppermint/Balm mint;arvensis\n')).toEqual([
      { genus: 'Mentha', name: 'Mentha ×piperita', common: 'Peppermint', text: ' mentha piperita peppermint balm mint ' },
      { genus: 'Mentha', name: 'Mentha arvensis', common: undefined, text: ' mentha arvensis ' },
    ]);
  });
});

describe('a misspelt query', () => {
  test.each([
    ['monstra', 'monstera'],
    ['photos', 'pothos'],
    ['philodendrum', 'philodendron'],
    ['calathia', 'calathea'],
    ['sansaveria', 'sansevieria'],
    ['fidle leaf fig', 'fiddle leaf fig'],
  ])('%s becomes %s', (typed, meant) => {
    expect(suggest(typed)).toBe(meant);
  });
  test('stays silent when nothing is close, or nothing is wrong', () => {
    expect(suggest('refrigerator')).toBeUndefined();
    expect(suggest('monstra cactus'), 'both words exist, but no plant has both').toBeUndefined();
    expect(suggest('monstera')).toBeUndefined();
    expect(suggest('')).toBeUndefined();
  });
});

test('each filter keeps some guides and drops most', () => {
  for (const [filter, fits] of Object.entries(FILTERS)) {
    const kept = GUIDES.filter(fits).length;
    expect(kept, filter).toBeGreaterThan(20);
    expect(kept, filter).toBeLessThan(75);
  }
});
