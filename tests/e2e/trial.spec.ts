import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import type { Garden } from '../../src/engine/plants.ts';
import { HOME, openHome } from './garden.ts';
import { expectFits, lowContrast, tab } from './helpers.ts';
import { cameraPhoto, files, fill, photosOf } from './phone.ts';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const title = (page: Page) => page.getByRole('heading', { level: 1 });
const row = (page: Page, name: string) => page.locator('main .row', { hasText: new RegExp(`^${name}`) });
async function openPlant(page: Page, name = 'Monstera') {
  await tab(page, 'Plants').click();
  await row(page, name).click();
  await expect(title(page)).toHaveText(name);
}
async function openBackup(page: Page) {
  await tab(page, 'Plants').click();
  await row(page, 'Backup').click();
  await expect(title(page)).toHaveText('Backup');
}
async function addPhoto(page: Page) {
  await openPlant(page);
  await page.locator('main input[type=file]').first().setInputFiles(await cameraPhoto(page));
  await expect.poll(async () => (await photosOf(page)).length).toBe(2);
}
/** WebKit without an iPhone writes _ for a space in the name. */
async function download(page: Page, name: string) {
  const [file] = await Promise.all([page.waitForEvent('download'), button(page, name).click()]);
  return { name: file.suggestedFilename().replaceAll('_', ' '), content: await readFile(await file.path()) };
}
const choose = (page: Page, content: string | Buffer) =>
  page.getByLabel('Choose a backup').setInputFiles({ name: 'Flora backup.txt', mimeType: 'text/plain', buffer: Buffer.from(content) });
const newest = async (page: Page): Promise<Garden> =>
  Object.entries(await files(page))
    .filter(([path]) => path.includes('garden-'))
    .map(([, content]) => JSON.parse(content) as { number: number; data: Garden })
    .sort((a, b) => b.number - a.number)[0].data;

test('a backup brings everything back, also on an empty phone', async ({ page, browser }) => {
  await openHome(page);
  await addPhoto(page);
  await openBackup(page);
  await expect(page.getByText('6 plants, 1 photo')).toBeVisible();
  await expect(page.getByText('No backup yet')).toBeVisible();
  const { name, content } = await download(page, 'Save a backup');
  expect(name).toBe('Flora backup 2026-12-22.txt');
  await expect(page.getByRole('status')).toHaveText('Backup saved');
  await expect(page.getByText('Last one today')).toBeVisible();
  const before = await newest(page);
  const pictures = await files(page);

  const other = await (await browser.newContext(test.info().project.use)).newPage();
  await openHome(other, { plants: [], spots: [] });
  await openBackup(other);
  await expect(button(other, 'Save a backup')).toBeDisabled();
  await choose(other, content);
  await expect(other.getByRole('heading', { name: 'Restore the backup of 22 December 2026?' })).toBeVisible();
  await expect(other.getByText('It holds 6 plants and 1 photo.', { exact: true })).toBeVisible();
  await button(other, 'Restore').click();
  await expect(other.getByRole('status')).toHaveText('6 plants restored');
  expect(await newest(other)).toEqual(before);
  const after = await files(other);
  for (const path of await photosOf(page)) expect(after[path]).toBe(pictures[path]);
  await other.reload();
  await openPlant(other);
  await expect(other.locator('img.hero')).toHaveAttribute('src', /^data:image\/jpeg/);
  await other.context().close();
});

test('restoring replaces the plants, and photos nobody shows any more go', async ({ page }) => {
  await openHome(page);
  await openBackup(page);
  const { content } = await download(page, 'Save a backup');
  await addPhoto(page);
  await openBackup(page);
  await choose(page, content);
  await expect(page.getByText('The 6 plants in Flora now will be replaced. You cannot undo this.')).toBeVisible();
  await expect(button(page, 'Cancel')).toBeFocused();
  await button(page, 'Cancel').click();
  expect(await photosOf(page)).toHaveLength(2);
  await choose(page, content);
  await button(page, 'Restore').click();
  await expect(page.getByRole('status')).toHaveText('6 plants restored');
  await expect.poll(() => photosOf(page)).toEqual([]);
  expect(await newest(page)).toEqual(HOME);
});

test('a file that is wrong, newer, cut off or changed leaves everything as it is', async ({ page }) => {
  await openHome(page);
  await addPhoto(page);
  await openBackup(page);
  const text = (await download(page, 'Save a backup')).content.toString();
  const lines = text.trimEnd().split('\n');
  const before = await files(page);
  const cases: [string, string][] = [
    ['hello', 'This is not a backup of Flora'],
    [text.replace('"format":1', '"format":2'), 'This backup needs a newer Flora'],
    [text.slice(0, text.length / 2), 'This backup is damaged'],
    [lines.slice(0, -1).join('\n'), 'This backup is damaged'],
    [[lines[0], lines[2]].join('\n'), 'This backup is damaged'],
    [text.replace(/"id":"[0-9a-f]{16}","large"/, '"id":"../garden/garden-0","large"'), 'This backup is damaged'],
  ];
  for (const [content, words] of cases) {
    await choose(page, content);
    await expect(page.getByRole('alert')).toContainText(words);
    await expect(page.getByRole('dialog')).toHaveCount(0);
  }
  expect(await files(page)).toEqual(before);
});

test('a full phone keeps the plants it has', async ({ page, browser }) => {
  await openHome(page);
  await addPhoto(page);
  await openBackup(page);
  const { content } = await download(page, 'Save a backup');
  const other = await (await browser.newContext(test.info().project.use)).newPage();
  const mine: Garden = { spots: [], plants: [{ id: 'fern', name: 'Fern', status: 'home', photos: [] }] };
  await openHome(other, mine);
  await openBackup(other);
  for (const full of ['', '/LIBRARY/garden']) {
    await choose(other, content);
    await fill(other, true, full);
    await button(other, 'Restore').click();
    await expect(other.getByRole('alert')).toContainText('Nothing has changed');
    await fill(other, false);
    expect(await newest(other)).toEqual(mine);
    await expect.poll(() => photosOf(other)).toEqual([]);
  }
  await other.context().close();
});

test('a card shows the plant, and nothing private', async ({ page }) => {
  await openHome(page, { ...HOME, plants: HOME.plants.map((plant) => (plant.id === 'monstera' ? { ...plant, cultivar: 'Thai Constellation', gotOn: '2025-03-02', price: '€ 80', seller: 'Anna' } : plant)) });
  // What the card writes, as it writes it.
  await page.evaluate(() => {
    const pen = CanvasRenderingContext2D.prototype;
    const real = pen.fillText;
    const written: string[] = ((window as unknown as { written: string[] }).written = []);
    pen.fillText = function (words, ...at) {
      written.push(words);
      return real.call(this, words, ...at);
    };
  });
  const written = () => page.evaluate(() => (window as unknown as { written: string[] }).written.splice(0));
  await addPhoto(page);
  await button(page, 'Share a card').click();
  await expect(page.getByRole('heading', { name: 'Share a card' })).toBeFocused();
  await expect(page.getByRole('img', { name: 'Card of Monstera' })).toBeVisible();
  await expectFits(page, 'card');
  expect(await written()).toEqual(['Monstera', 'Monstera deliciosa', 'Cultivar ‘Thai Constellation’', 'At home since March 2025', 'Stack’d Flora'].map((words) => expect.stringMatching(words.replace('Cultivar ', '').replace(/[‘’]/g, '.'))));
  const { name, content } = await download(page, 'Share');
  expect(name).toBe('Flora card.jpg');
  expect(content.subarray(0, 3).toString('hex')).toBe('ffd8ff');
  // Red is on top in the photo, so it fills the card from its first pixels.
  const color = await page.getByRole('img', { name: 'Card of Monstera' }).evaluate((image: HTMLImageElement) => {
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [image.naturalWidth, image.naturalHeight];
    const pen = canvas.getContext('2d')!;
    pen.drawImage(image, 0, 0);
    return [canvas.width, canvas.height, ...pen.getImageData(540, 100, 1, 1).data.slice(0, 3)];
  });
  expect(color.slice(0, 2)).toEqual([1080, 1350]);
  expect(color[2]).toBeGreaterThan(200);
  expect(color[4]).toBeLessThan(60);
  await button(page, 'Close').click();
  await expect(button(page, 'Share a card')).toBeFocused();

  await tab(page, 'Plants').click();
  await tab(page, 'Plants').click();
  await page.getByRole('button', { name: /^Wishlist/ }).click();
  await button(page, 'Share my wishlist').click();
  await expect(page.getByRole('img', { name: 'My plant wishlist' })).toBeVisible();
  expect(await written()).toEqual(['My plant wishlist', 'Hoya', 'Hoya kerrii', 'Stack’d Flora']);
});

test('the iPhone check on GitHub still finds its way through the app', async ({ page }) => {
  test.slow();
  await page.route('/trial.js', async (route) => route.fulfill({ contentType: 'text/javascript', body: await readFile('tests/iphone/trial.js', 'utf8') }));
  // Two things only an iPhone does: it takes over the size of the text, and keeps the file it shares.
  await page.addInitScript(() => document.addEventListener('DOMContentLoaded', () => (document.documentElement.style.fontSize = '120%')));
  page.on('download', async (file) =>
    page.evaluate(
      ([name, data]) => (window as any).Capacitor.Plugins.Filesystem.writeFile({ directory: 'CACHE', path: `share/${name}`, data, encoding: 'utf8', recursive: true }),
      [file.suggestedFilename(), await readFile(await file.path(), 'utf8')],
    ),
  );
  for (const step of ['added', 'closed', 'restarted']) {
    await page.goto('/');
    await page.evaluate((name) => localStorage.setItem('CapacitorStorage.trial', name), step);
    await page.addScriptTag({ url: '/trial.js', type: 'module' });
    const report = async () => (await files(page))[`/LIBRARY/trial-${step}.txt`];
    await expect.poll(report, { timeout: 75_000 }).toBeTruthy(); // it gives up by itself after a minute
    expect(await report()).toMatch(step === 'restarted' ? /^ok, photo .*, text 120%, card 1080 x 1350, backup of \d+ letters, done after [\d.]+ s$/ : /^ok, photo \d+ x \d+ .*, done after [\d.]+ s$/);
  }
});

test('Today counts how often a check came at the right time', async ({ page }) => {
  await openHome(page);
  // Of the last 14 days: moist 10, dry 12, dry 15 and dry 20 December.
  await expect(row(page, 'Checks at the right time')).toContainText('Dry soil in 3 of 4 checks, last 14 days');
});

test('the pages fit, and the text can be read, also when it is large', async ({ page }) => {
  await openHome(page);
  await openBackup(page);
  await expectFits(page, 'backup');
  expect(await page.evaluate(lowContrast, 'backup')).toEqual([]);
  // The largest text Flora takes over from the iPhone's settings.
  await page.evaluate(() => (document.documentElement.style.fontSize = '160%'));
  await expectFits(page, 'backup-large');
  for (const name of ['Today', 'Plants', 'Library', 'Light']) {
    await tab(page, name).click();
    await tab(page, name).click();
    await expect(title(page)).toBeVisible();
    await expectFits(page, `${name}-large`);
  }
  await openPlant(page);
  await expectFits(page, 'plant-large');
  await button(page, 'Share a card').click();
  await expect(page.getByRole('img', { name: 'Card of Monstera' })).toBeVisible();
  await expectFits(page, 'card-large');
});

test('the finished app loads nothing from elsewhere', async ({ page }) => {
  await openHome(page);
  await expect(title(page)).toBeVisible();
  const blocked = await page.evaluate(async () => {
    const told: string[] = [];
    document.addEventListener('securitypolicyviolation', (event) => told.push(event.effectiveDirective));
    await fetch('https://example.invalid/').catch(() => {});
    const script = document.createElement('script');
    script.textContent = 'window.ran = true';
    document.body.append(script);
    await new Promise((done) => setTimeout(done));
    return [told.sort(), 'ran' in window];
  });
  expect(blocked).toEqual([['connect-src', 'script-src-elem'], false]);
});
