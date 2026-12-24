import { GENERA } from './genera.ts';
import { GUIDES } from './guides.ts';
import file from './names.txt?raw';
import type { Guide } from './types.ts';

/** Small letters without accents or signs, so "Devil’s ivy", "devils ivy" and "DEVIL'S IVY" are the same. */
export const plain = (words: string) =>
  words
    .normalize('NFD')
    .replace(/[\u0300-\u036f'’‘]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

export interface Name {
  genus: string;
  /** Scientific name, as it is written. */
  name: string;
  common?: string;
  /** What a search looks through. */
  text: string;
}

/** How many names names.txt holds. A test counts them. */
export const NAME_COUNT = 52_810;

/** Each line is a genus, a tab, then its species: "gloriosum=Velvet philodendron/Another name;hastatum". */
export function readNames(lines: string): Name[] {
  return lines
    .trimEnd()
    .split('\n')
    .flatMap((line) => {
      const [genus, species] = line.split('\t');
      const start = ` ${genus.toLowerCase()} `;
      return species.split(';').map((entry) => {
        const [epithet, common] = entry.split('=');
        const rest = /^[a-z]+$/.test(entry) ? entry : plain(entry);
        return { genus, name: `${genus} ${epithet}`, common: common?.split('/')[0], text: `${start}${rest} ` };
      });
    });
}

let names: Name[] | undefined;
/** Read once, at the first search. */
export const allNames = () => (names ??= readNames(file));

/** Every word has to start a word of the plant's names, or be the plural of one: "air plants" finds the air plant. */
const has = (text: string, words: string[]) =>
  words.every((word) => text.includes(` ${word}`) || (/[^s]s$/.test(word) && text.includes(` ${word.slice(0, -1)} `)));
/** People type the × of a hybrid as the letter x, and the names here have neither. */
const wordsOf = (query: string) => plain(query).split(' ').filter((word, at) => word && (word !== 'x' || at === 0));

const byCommon = [...GUIDES].sort((a, b) => a.common.localeCompare(b.common, 'en'));
const texts = new Map(byCommon.map((guide) => [guide, ` ${plain([guide.common, guide.name, ...guide.also, guide.find].join(' '))} `]));

/** Best first, each from A to Z: everyday names that start with the query, plants also called exactly that, scientific names that start with it, those with it in an everyday name, and the others. */
export function findGuides(query: string): Guide[] {
  const words = wordsOf(query);
  if (query.trim() && !words.length) return []; // letters no plant here is written with
  const found = byCommon.filter((guide) => has(texts.get(guide)!, words));
  const typed = words.join(' ');
  const start = typed.replace(/([^s])s$/, '$1');
  const place = ({ common, name, also, find }: Guide) => {
    if (plain(common).startsWith(start)) return 0;
    if ([...also, ...(find?.split(', ') ?? [])].some((one) => [typed, start].includes(plain(one)))) return 1;
    if (plain(name).startsWith(start)) return 2;
    return has(` ${plain([common, ...also].join(' '))} `, words) ? 3 : 4;
  };
  return found.sort((a, b) => place(a) - place(b));
}

/** Guides by each of their names, spelled out. A name that two of them share leads to neither. */
const called = new Map<string, Guide | undefined>();
for (const guide of GUIDES) {
  for (const name of [guide.name, guide.common, ...guide.also, ...(guide.find?.split(', ') ?? [])]) {
    const words = wordsOf(name).join(' ');
    called.set(words, called.has(words) && called.get(words) !== guide ? undefined : guide);
  }
}

/** The guide of a plant called exactly this, also by an older name. A cultivar after the species does not matter. */
export function guideCalled(name: string): Guide | undefined {
  const words = wordsOf(name);
  return called.get(words.join(' ')) ?? called.get(words.slice(0, 2).join(' '));
}

/** Plants with an everyday name come first: those are the ones people grow. */
export function findNames(query: string): Name[] {
  const words = wordsOf(query);
  const found = words.length ? allNames().filter((entry) => has(entry.text, words)) : [];
  return [...found.filter((entry) => entry.common), ...found.filter((entry) => !entry.common)];
}

const known = [...new Set([...[...texts.values()].flatMap((text) => text.trim().split(' ')), ...Object.keys(GENERA).map(plain)])];

/** The same query with misspelt words put right, or nothing when that finds no plant either. */
export function suggest(query: string): string | undefined {
  const words = wordsOf(query);
  const fixed = words.map((word) => (known.some((other) => other.startsWith(word)) ? word : nearest(word)));
  const better = fixed.join(' ');
  if (fixed.includes(undefined) || better === words.join(' ')) return undefined;
  return findGuides(better).length || findNames(better).length ? better : undefined;
}

function nearest(word: string): string | undefined {
  const most = word.length < 4 ? 0 : word.length < 6 ? 1 : 2; // in a short word, one letter more makes another word
  let best: string | undefined;
  let least = most + 1;
  for (const other of known) {
    if (Math.abs(other.length - word.length) >= least) continue;
    const steps = distance(word, other);
    if (steps < least) [best, least] = [other, steps];
  }
  return best;
}

/** How many letters to add, drop, change or swap to turn one word into the other. */
function distance(a: string, b: string): number {
  let before: number[] = [];
  let last = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      const same = a[i - 1] === b[j - 1] ? 0 : 1;
      row[j] = Math.min(last[j] + 1, row[j - 1] + 1, last[j - 1] + same);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], before[j - 2] + 1);
    }
    [before, last] = [last, row];
  }
  return last[b.length];
}
