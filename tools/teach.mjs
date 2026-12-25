// Teaches the plant model the houseplants it does not know, and says how well that went.
//
//   node tools/teach.mjs <folder for the photos> [--check]
//
// Takes the photos listed in examples.json (fetches those the folder does not hold), looks at them with
// the app's own code, and writes public/recognise/taught.json: one row of numbers per plant. The rows of the
// plants the model already knew stay as they are. With --check it writes nothing.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const FOLDS = 8;
const STEPS = 250;
/** Keeps the numbers small. Chosen on part of the photos and checked on the others, and so is the next one. */
const DECAY = 1e-4;
/** Taught from few photos, so they have to look a little more likely than the plants the model knows well. */
const MODESTY = 0.5;

const [folder, check] = process.argv.slice(2);
const OUT = 'public/recognise/';
const examples = JSON.parse(readFileSync('tools/examples.json', 'utf8'));
const fileOf = ({ plant, id }) => `${plant}-${id}.jpg`;

mkdirSync(folder, { recursive: true });
const missing = examples.filter((one) => !existsSync(path.join(folder, fileOf(one))));
for (const one of missing) {
  const answer = await fetch(one.url);
  if (!answer.ok) throw new Error(`${one.url} answered ${answer.status}`);
  writeFileSync(path.join(folder, fileOf(one)), Buffer.from(await answer.arrayBuffer()));
}

if (!existsSync(`${OUT}taught.json`)) writeFileSync(`${OUT}taught.json`, '{ "names": [], "rows": "" }\n');
const server = await createServer({ server: { port: 0, hmr: false }, logLevel: 'silent' });
await server.listen();
const { guideSeen, hasCare, suggestions } = await server.ssrLoadModule('/src/library/recognise.ts');
const { guideOf } = await server.ssrLoadModule('/src/library/library.ts');

// What the model sees in each photo.
const browser = await chromium.launch();
const seen = [];
await Promise.all(
  [0, 1, 2].map(async (part) => {
    const page = await browser.newPage();
    await page.route('**/photo/*', (route) => route.fulfill({ path: path.join(folder, decodeURIComponent(route.request().url().split('/').pop())) }));
    await page.goto(server.resolvedUrls.local[0]);
    await page.evaluate(async () => (window.eye = await (await import('/src/native/recognise.ts')).openEye()));
    for (let i = part; i < examples.length; i += 3) {
      seen[i] = await page.evaluate(async (url) => {
        const photo = new Image();
        photo.src = url;
        await photo.decode();
        return [...(await window.eye.look(photo))];
      }, `/photo/${encodeURIComponent(fileOf(examples[i]))}`);
    }
  }),
);
await browser.close();

// What the model makes of that, before the shares are worked out.
const about = JSON.parse(readFileSync(`${OUT}names.json`, 'utf8'));
const { width, names } = about;
const file = readFileSync(`${OUT}plants.tflite`);
const numbers = (start, count) => Float64Array.from(new Float16Array(new Uint8Array(file.subarray(start, start + count * 2)).buffer));
const weights = numbers(about.weights, names.length * width);
const bias = numbers(about.bias, names.length);
const times = (rows, at, photo) => {
  let sum = 0;
  for (let i = 0; i < width; i++) sum += rows[at * width + i] * photo[i];
  return sum;
};
const old = seen.map((photo) => names.map((_, n) => bias[n] + times(weights, n, photo)));

const guides = names.map((name) => guideSeen(name)?.id);
const plants = [...new Set(examples.map(({ plant }) => plant))].filter((plant) => !guides.includes(plant)).sort();
for (const plant of plants) if (guideSeen(guideOf(plant).name)?.id !== plant) throw new Error(`${plant} would not lead to its guide`);
// The same weights as in suggestions(): the plants to teach compete with what the app will show.
const rare = names.map((name, n) => (guides[n] ? 0 : Math.log((about.indoor[n] === '1' ? 1 : 0.1) * (hasCare(name) ? 1 : 0.1))));

/** A row and a bias for each plant to teach, from these examples. */
function teach(from) {
  const target = from.map((i) => plants.indexOf(examples[i].plant));
  const count = plants.map((_, p) => target.filter((one) => one === p).length);
  const others = target.filter((one) => one < 0).length;
  const share = target.map((p) => (p < 0 ? new Set(guides.filter(Boolean)).size / others : 1 / count[p])); // each plant counts the same
  const all = share.reduce((a, b) => a + b);
  const top = from.map((i) => old[i].reduce((best, one, n) => Math.max(best, one + rare[n]), -Infinity));
  const rest = from.map((i, k) => old[i].reduce((sum, one, n) => sum + Math.exp(one + rare[n] - top[k]), 0));
  const size = plants.length * (width + 1); // the biases come last
  const row = new Float64Array(size).fill(-2, plants.length * width);
  const [speed, spread] = [new Float64Array(size), new Float64Array(size)];
  for (let step = 1; step <= STEPS; step++) {
    const slope = row.map((one, i) => (i < plants.length * width ? DECAY * one : 0));
    from.forEach((i, k) => {
      const likely = plants.map((_, p) => Math.exp(Math.min(50, times(row, p, seen[i]) + row[plants.length * width + p] - top[k])));
      const sum = likely.reduce((a, b) => a + b, rest[k]);
      likely.forEach((one, p) => {
        const off = ((one / sum - (target[k] === p ? 1 : 0)) * share[k]) / all;
        for (let n = 0; n < width; n++) slope[p * width + n] += off * seen[i][n];
        slope[plants.length * width + p] += off;
      });
    });
    const pace = 0.02 * Math.min(1, 2 * (1 - step / STEPS) + 0.05);
    for (let i = 0; i < size; i++) {
      speed[i] = 0.9 * speed[i] + 0.1 * slope[i];
      spread[i] = 0.999 * spread[i] + 0.001 * slope[i] ** 2;
      row[i] -= (pace * (speed[i] / (1 - 0.9 ** step))) / (Math.sqrt(spread[i] / (1 - 0.999 ** step)) + 1e-8);
    }
  }
  return row.map((one, i) => (i < plants.length * width ? one : one - MODESTY));
}

// Each photographer's photos are tested by what the others' photos taught.
const people = [...new Set(examples.map(({ by }) => by.toLowerCase()))].sort();
const fold = examples.map(({ by }) => people.indexOf(by.toLowerCase()) % FOLDS);
const allNames = [...names, ...plants.map((plant) => guideOf(plant).name)];
const indoor = allNames.map((_, n) => about.indoor[n] !== '0');
const results = [];
for (let one = 0; one < FOLDS; one++) {
  const row = teach(examples.flatMap((_, i) => (fold[i] === one ? [] : [i])));
  examples.forEach(({ plant }, i) => {
    if (fold[i] !== one) return;
    const scores = [...old[i], ...plants.map((_, p) => times(row, p, seen[i]) + row[plants.length * width + p])];
    const best = Math.max(...scores);
    const { sure, plants: found } = suggestions(allNames, indoor, [Float32Array.from(scores, (score) => Math.exp(score - best))]);
    const place = found.findIndex((other) => other.plant.id === plant);
    results.push({ plant, sure, first: place === 0, three: place >= 0 });
  });
}
const part = (list, is) => `${Math.round((100 * list.filter(is).length) / list.length)}%`;
const line = (title, list) => console.log(`${title.padEnd(30)} ${String(list.length).padStart(4)} photos: first ${part(list, (r) => r.first)}, among three ${part(list, (r) => r.three)}`);
for (const plant of plants) line(plant, results.filter((r) => r.plant === plant));
line('taught', results.filter((r) => plants.includes(r.plant)));
line('known', results.filter((r) => !plants.includes(r.plant)));
line('all', results);
const sure = results.filter((r) => r.sure);
console.log(`"Most likely" in ${part(results, (r) => r.sure)} of the photos, and right in ${part(sure, (r) => r.first)} of those`);

if (!check) {
  const row = teach(examples.map((_, i) => i));
  const rows = Buffer.from(Float16Array.from(row).buffer).toString('base64');
  writeFileSync(`${OUT}taught.json`, `${JSON.stringify({ names: allNames.slice(names.length), rows }, undefined, 0)}\n`);
  console.log(`${plants.length} plants written`);
}
await server.close();
