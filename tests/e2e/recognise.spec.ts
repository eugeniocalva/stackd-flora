// The plant model in the browser's own engine. On GitHub that is WebKit too, the engine of the iPhone.
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

/** What the untouched model said on the PC about each photo in the library: the name and how sure it was. */
const EXPECTED = JSON.parse(readFileSync(new URL('recognise.json', import.meta.url), 'utf8')) as Record<string, [string, number]>;

test('the model sees the same plants here as on the PC', async ({ page }) => {
  const outside: string[] = [];
  page.on('request', (request) => new URL(request.url()).origin === 'http://localhost:5191' || /^(data|blob):/.test(request.url()) || outside.push(request.url()));
  await page.goto('/');
  const found = await page.evaluate(async (ids) => {
    const refused: string[] = [];
    addEventListener('securitypolicyviolation', ({ effectiveDirective, blockedURI }) => refused.push(`${effectiveDirective} ${blockedURI}`));
    const start = performance.now();
    const { openEye } = (await import(`${location.origin}/recognise/eye.js`)) as typeof import('../../src/native/recognise.ts');
    let eye = await openEye();
    const opened = performance.now() - start;
    // The untouched model did not know the plants Flora taught it, so they are left out here.
    const known = ((await (await fetch('/recognise/names.json')).json()) as { names: string[] }).names.length;
    const old = (all: Float32Array) => {
      const shares = all.slice(0, known);
      const sum = shares.reduce((a, b) => a + b);
      return shares.map((share) => share / sum);
    };
    const times: number[] = [];
    const plants: Record<string, [string, number]> = {};
    for (const id of ids) {
      const photo = new Image();
      photo.src = `/plants/${id}.webp`;
      await photo.decode();
      const before = performance.now();
      const all = eye.name(await eye.look(photo));
      times.push(performance.now() - before);
      const shares = old(all);
      const best = shares.indexOf(Math.max(...shares));
      plants[id] = [eye.names[best], shares[best]];
    }
    // Plants the model never learned, which Flora taught it.
    const taught: Record<string, string> = {};
    for (const id of ['phalaenopsis', 'begonia-rex', 'gynura-aurantiaca', 'peperomia-argyraea', 'nepenthes']) {
      const photo = new Image();
      photo.src = `/plants/${id}.webp`;
      await photo.decode();
      const shares = eye.name(await eye.look(photo));
      taught[id] = eye.names[shares.indexOf(Math.max(...shares))];
    }
    // Closed and opened again, as it will be for the next plant.
    eye.close();
    eye = await openEye();
    const photo = new Image();
    photo.src = '/plants/monstera-deliciosa.webp';
    await photo.decode();
    const again = Math.max(...old(eye.name(await eye.look(photo))));
    eye.close();
    return { opened, times, plants, taught, again, refused };
  }, Object.keys(EXPECTED));

  const names = Object.entries(EXPECTED);
  const other = names.filter(([id, [name]]) => found.plants[id][0] !== name).map(([id, [name, share]]) => `${id}: ${found.plants[id].join(' ')} instead of ${name} ${share}`);
  const off = Math.max(...names.map(([id, [name, share]]) => (found.plants[id][0] === name ? Math.abs(found.plants[id][1] - share) : 0)));
  const middle = found.times.toSorted((a, b) => a - b)[names.length >> 1];
  console.log(
    `${test.info().project.name}: ready in ${Math.round(found.opened)} ms, a photo in ${Math.round(middle)} ms, at most ${Math.round(Math.max(...found.times))}.`,
    `${names.length - other.length} of ${names.length} the same, the share at most ${off.toFixed(2)} off. ${other.join('; ')}`,
  );

  expect(found.refused).toEqual([]);
  expect(outside, 'something was asked from outside the app').toEqual([]);
  expect(found.again).toBeCloseTo(found.plants['monstera-deliciosa'][1], 3);
  expect(found.taught).toEqual({
    phalaenopsis: 'Phalaenopsis',
    'begonia-rex': 'Begonia rex',
    'gynura-aurantiaca': 'Gynura aurantiaca',
    'peperomia-argyraea': 'Peperomia argyreia',
    nepenthes: 'Nepenthes',
  });
  // Another engine draws a photo a touch differently, which may tip a guess that was never sure.
  expect(other.length).toBeLessThanOrEqual(names.length * 0.05);
  expect(names.filter(([id, [name, share]]) => share >= 0.9 && found.plants[id][0] !== name)).toEqual([]);
  expect(middle).toBeLessThan(2000);
});
