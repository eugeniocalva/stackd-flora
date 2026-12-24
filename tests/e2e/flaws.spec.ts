// What the deep testing round of December 2026 found. Each test does what went wrong then.
// The numbers are those of the report. Flaws in plain rules have their test beside the rule in src/.
import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import type { Garden, Plant } from '../../src/engine/plants.ts';
import { HOME, openHome } from './garden.ts';
import { expectFits, lowContrast, tab } from './helpers.ts';
import { files, fill, openWith, pretend, saved } from './phone.ts';

const NOW = '2026-12-22T12:40:00+01:00';
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: true });
const title = (page: Page) => page.getByRole('heading', { level: 1 });
const row = (page: Page, name: string) => page.locator('main .row', { hasText: new RegExp(`^${name}`) });
const sheet = (page: Page) => page.getByRole('dialog').last();
const garden = async (page: Page) =>
  Object.entries(await files(page))
    .filter(([path]) => path.includes('garden-'))
    .map(([, content]) => JSON.parse(content) as { number: number; data: Garden })
    .sort((a, b) => b.number - a.number)[0].data;
const plantIn = async (page: Page, name: string) => (await garden(page)).plants.find((plant) => plant.name === name)!;
async function openPlant(page: Page, name: string) {
  await tab(page, 'Plants').click();
  await row(page, name).click();
  await expect(title(page)).toHaveText(name);
}
/** Settings as the phone has them before the app starts. */
const settings = (page: Page, all: Record<string, string>) =>
  page.addInitScript((given) => {
    for (const [key, value] of Object.entries(given)) if (!localStorage.getItem(`CapacitorStorage.${key}`)) localStorage.setItem(`CapacitorStorage.${key}`, value);
  }, all);
interface Sky { on: string; night: number; high?: number }
/** A forecast for Milan that is an hour old. */
const forecast = (page: Page, now: string, days: Sky[]) =>
  settings(page, {
    weather: JSON.stringify({
      place: { name: 'Milan', latitude: 45.46, longitude: 9.19 },
      got: { at: new Date(+new Date(now) - 3_600_000).toISOString(), days: days.map((day) => ({ high: 12, rain: 0, coming: 0, ...day })) },
    }),
  });
const outside = (name: string, more: Partial<Plant> = {}): Plant => ({ id: name.toLowerCase(), name, status: 'home', photos: [], spot: 'balcony', checks: [{ id: 'a', found: 'dry', on: '2026-12-20' }], ...more });
const LEMON = outside('Lemon', { species: 'Citrus limon' });

test('1: plants that cannot be read can be brought back from a backup', async ({ page, browser }) => {
  await openHome(page, HOME, NOW);
  await tab(page, 'Plants').click();
  await row(page, 'Backup').click();
  const [file] = await Promise.all([page.waitForEvent('download'), button(page, 'Save a backup').click()]);
  const buffer = await readFile(await file.path());

  const other = await (await browser.newContext(test.info().project.use)).newPage();
  await other.clock.install({ time: new Date(NOW) });
  await openWith(other, ['{"format":1,"number":7,"da', '{"format":1,"number":8,"dat']);
  await expect(other.getByRole('alert')).toContainText('Flora cannot open your plants');
  await expectFits(other, 'cannot-open');
  const choose = (content: Buffer) => other.getByLabel('Restore a backup').setInputFiles({ name: 'Flora backup.txt', mimeType: 'text/plain', buffer: content });
  await choose(Buffer.from('hello'));
  await expect(other.getByText('This is not a backup of Flora')).toBeVisible();
  await choose(buffer);
  await expect(sheet(other)).toContainText('It takes the place of the plants that Flora cannot open.');
  await button(other, 'Cancel').click();
  expect(Object.values(await files(other))).toContain('{"format":1,"number":8,"dat'); // not a letter was touched
  await choose(buffer);
  await fill(other, true);
  await button(other, 'Restore').click();
  await expect(other.getByText('Flora could not restore the backup')).toBeVisible();
  await fill(other, false);
  await choose(buffer);
  await button(other, 'Restore').click();
  await expect(other.getByText('Check the soil')).toBeVisible();
  await other.reload();
  await expect(other.getByText('Check the soil')).toBeVisible();
  expect(await garden(other)).toEqual(HOME);
  await other.context().close();
});

test('1: plants of a newer Flora are not offered a backup', async ({ page }) => {
  await openWith(page, [saved(HOME, 2, 9)]);
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByLabel('Restore a backup')).toHaveCount(0);
});

test('2: a fresh reading waits for you, on the Light tab, at a spot and next to a lux meter', async ({ page }) => {
  await openHome(page, HOME, NOW);
  const measure = async (name = 'Measure light') => {
    await button(page, name).click();
    await page.clock.runFor(10_000);
  };
  const estimate = page.getByText('An estimate, taken at');
  await tab(page, 'Light').click();
  await measure();
  await button(page, 'New spot').click();
  await page.getByLabel('Name of the spot').fill('Shelf');
  await tab(page, 'Plants').click();
  await tab(page, 'Light').click();
  await expect(estimate).toBeVisible();
  await expect(page.getByLabel('Name of the spot')).toHaveValue('Shelf');
  await row(page, 'Monstera').first().click();
  await page.getByRole('button', { name: /^(Back|Light)$/ }).first().click();
  await expect(estimate).toBeVisible();
  await button(page, 'Save reading').click();
  await expect(title(page)).toHaveText('Shelf');
  expect((await garden(page)).spots.at(-1)).toMatchObject({ name: 'Shelf', readings: [{}] });

  await measure('Measure again');
  await tab(page, 'Today').click();
  await tab(page, 'Light').click();
  await expect(estimate).toBeVisible();
  await button(page, 'Throw this reading away').click();
  await tab(page, 'Today').click();
  await tab(page, 'Light').click();
  await expect(estimate).toHaveCount(0); // what you threw away stays away

  // A spot you chose for it and then deleted is no longer chosen.
  await button(page, 'Back').click();
  await measure();
  await button(page, 'Shelf').click();
  await row(page, 'Olive').first().click();
  await tab(page, 'Plants').click();
  await button(page, 'Edit the spot Shelf').click();
  await button(page, 'Delete this spot').click();
  await button(page, 'Delete').click();
  await tab(page, 'Light').click();
  await page.getByRole('button', { name: 'Back' }).first().click();
  await expect(estimate).toBeVisible();
  await expect(page.locator('.choice [aria-pressed=true]')).toHaveCount(0);
  await button(page, 'Throw this reading away').click();

  await tab(page, 'Today').click();
  await page.locator('[data-opens="compare"]').first().click();
  await page.getByLabel('Which spot?').fill('Desk');
  await measure();
  const meter = page.getByLabel(/lux meter/i).last();
  await expect(meter).toBeVisible();
  await tab(page, 'Plants').click();
  await tab(page, 'Today').click();
  await expect(meter).toBeVisible();
});

test('3: a frost warning stays until the morning', async ({ page }) => {
  const now = '2026-12-22T00:30:00+01:00';
  await forecast(page, now, [{ on: '2026-12-21', night: -3 }, { on: '2026-12-22', night: 13 }, { on: '2026-12-23', night: 13 }]);
  await openHome(page, { ...HOME, plants: [LEMON] }, now);
  await expect(page.getByRole('region', { name: '−3° this night' })).toContainText('Lemon');
  await page.clock.runFor(11 * 3_600_000);
  await expect(page.getByRole('region', { name: /night/ })).toHaveCount(0);
});

test('5: large text never breaks a word in two', async ({ page }) => {
  await forecast(page, NOW, ['22', '23', '24', '25', '26', '27', '28'].map((day) => ({ on: `2026-12-${day}`, night: -3 })));
  const spots = HOME.spots.map((spot) => ({ ...spot, readings: [{ id: 'r', at: '2026-12-10T11:00:00.000Z', lux: 700 }] }));
  await openHome(page, { spots, plants: [...HOME.plants, LEMON, outside('Golden pothos', { species: 'Epipremnum aureum' })] }, NOW);
  await page.addStyleTag({ content: 'html { font-size: 160% !important }' });
  const broken = () =>
    page.evaluate(() => {
      const [found, all, range] = [new Set<string>(), document.createTreeWalker(document.querySelector('main')!, NodeFilter.SHOW_TEXT), document.createRange()];
      for (let node = all.nextNode() as Text | null; node; node = all.nextNode() as Text | null) {
        if (!node.parentElement!.checkVisibility()) continue;
        for (const { 0: word, index } of node.data.matchAll(/[\p{L}\d]{2,}/gu)) {
          range.setStart(node, index);
          range.setEnd(node, index + word.length);
          if (new Set([...range.getClientRects()].map(({ top }) => Math.round(top))).size > 1) found.add(word);
        }
      }
      return [...found];
    });
  const nothingBroken = async (name: string) => {
    expect(await broken(), name).toEqual([]);
    await expectFits(page, `large-${name}`);
  };
  await nothingBroken('today');
  await page.locator('[data-opens="weather"]').click();
  await expect(page.getByText('Too cold').first()).toBeVisible();
  await nothingBroken('weather');
  await tab(page, 'Light').click();
  await nothingBroken('light');
  await row(page, 'Balcony').click();
  await expect(page.getByText('Too cold now').first()).toBeVisible();
  await nothingBroken('spot');
  await tab(page, 'Library').click();
  await nothingBroken('library');
});

test('6: only the plants you choose stay out in the cold, and you can take it back', async ({ page }) => {
  await forecast(page, NOW, [{ on: '2026-12-22', night: -3 }, { on: '2026-12-23', night: 13 }]);
  await openHome(page, { ...HOME, plants: [LEMON, outside('Monstera', { species: 'Monstera deliciosa', coldOk: 4 })] }, NOW);
  const card = page.getByRole('region', { name: '−3° tonight' });
  await expect(card.getByRole('listitem')).toHaveCount(2);
  await button(page, 'Some can stay out').click();
  await expect(button(page, 'Save')).toBeDisabled();
  await expectFits(page, 'which-stay');
  expect(await page.evaluate(lowContrast, 'which-stay')).toEqual([]);
  await button(page, 'Lemon').click();
  await button(page, 'Save').click();
  await expect(page.locator('.noted')).toContainText('Lemon can stay out down to −3°.');
  await expect(card.getByRole('listitem')).toHaveCount(1);
  await expect(card).toContainText('Monstera');
  await button(page, 'It can stay out').click();
  await expect(card).toHaveCount(0);
  await button(page, 'Undo').click();
  await expect(card).toContainText('Monstera');
  await expect(page.locator('.noted')).toHaveCount(0);
  expect([(await plantIn(page, 'Lemon')).coldOk, (await plantIn(page, 'Monstera')).coldOk]).toEqual([-3, 4]);
});

test('7: a plant that comes back starts again', async ({ page }) => {
  const checks = ['10', '14', '18'].map((day) => ({ id: day, on: `2025-01-${day}`, found: 'dry' as const }));
  const old: Plant = { id: 'fern', name: 'Fern', status: 'past', photos: [], gotOn: '2024-03-02', end: { why: 'given', on: '2025-02-01' }, checks };
  await openHome(page, { spots: [], plants: [old] }, NOW);
  await tab(page, 'Plants').click();
  await button(page, 'Past 1').click();
  await row(page, 'Fern').click();
  await button(page, 'I have it again').click();
  await button(page, 'Save').click();
  await expect(page.getByText('About every 9 days')).toBeVisible();
  await expect(page.getByText('Learned')).toHaveCount(0);
  expect(await plantIn(page, 'Fern')).toMatchObject({ status: 'home', gotOn: '2026-12-22', checks });
  await tab(page, 'Today').click();
  await expect(page.getByText('Check the soil')).toBeVisible();
  await expect(page.getByText('703 days ago')).toHaveCount(0);
});

test('8: the place for the weather can be removed', async ({ page }) => {
  await forecast(page, NOW, [{ on: '2026-12-22', night: 3 }]);
  await openHome(page, HOME, NOW);
  await row(page, 'Milan').click();
  await button(page, 'Remove this place').click();
  await expect(page.getByLabel('Town')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('CapacitorStorage.weather') ?? '')).not.toContain('Milan');
  await tab(page, 'Today').click();
  await expect(page.getByText('Milan')).toHaveCount(0);
});

test('9: a very long name is cut, and one from before does not stop a backup', async ({ page }) => {
  await openHome(page, { ...HOME, plants: [{ id: 'long', name: 'plant from the market '.repeat(40), status: 'home', photos: [] }] }, NOW);
  await tab(page, 'Library').click();
  await page.getByRole('searchbox').pressSequentially('qwertyuiop '.repeat(9));
  await button(page, 'Add it by hand').click();
  expect((await page.getByLabel('Name', { exact: true }).inputValue()).length).toBeLessThanOrEqual(80);
  await button(page, 'Cancel').click();
  await tab(page, 'Plants').click();
  await row(page, 'Backup').click();
  await Promise.all([page.waitForEvent('download'), button(page, 'Save a backup').click()]);
  await expect(page.getByText('Backup saved')).toBeVisible();
});

test('10, 13: a spot with readings asks before it goes, and is worth a backup without any plant', async ({ page }) => {
  const readings = ['10', '11'].map((day) => ({ id: day, at: `2026-12-${day}T11:00:00.000Z`, lux: 4_000 }));
  await openHome(page, { plants: [], spots: [{ id: 's', name: 'South window', outdoors: false, readings }] }, NOW);
  await tab(page, 'Plants').click();
  await row(page, 'Backup').click();
  await expect(button(page, 'Save a backup')).toBeEnabled();
  await tab(page, 'Light').click();
  await row(page, 'South window').click();
  await button(page, 'Edit the spot South window').click();
  await button(page, 'Delete this spot').click();
  await expect(sheet(page)).toContainText('Its 2 light readings go too, and you cannot undo this.');
  await button(page, 'Keep it').click();
  expect((await garden(page)).spots).toHaveLength(1);
  await button(page, 'Delete this spot').click();
  await button(page, 'Delete').click();
  await expect(title(page)).toHaveText('Light');
  expect((await garden(page)).spots).toEqual([]);
});

test('11: a comparison with a lux meter asks before it goes', async ({ page }) => {
  const entry = { spot: 'Kitchen', meter: 1_000, lux: 900, spread: 0.02, steady: true, model: 'iPhone17,1', aperture: 1.9, exposure: 0.01, iso: 100, offset: 0 };
  await settings(page, { 'light-log': JSON.stringify(['20', '21'].map((day) => ({ ...entry, at: `2026-12-${day}T11:00:00.000Z` }))) });
  await openHome(page, HOME, NOW);
  await page.locator('[data-opens="compare"]').first().click();
  const all = page.locator('details summary.row');
  await all.first().click();
  await button(page, 'Delete this reading').first().click();
  await button(page, 'Keep it').click();
  await expect(all).toHaveCount(2);
  await button(page, 'Delete this reading').first().click();
  await button(page, 'Delete').click();
  await expect(all).toHaveCount(1);
});

test('12: deleting a check asks first, and the end of a rescue plan can be taken back', async ({ page }) => {
  const sick = HOME.plants.map((plant) => (plant.id === 'snakeplant' ? { ...plant, rescues: [{ id: 'r', cause: 'wet' as const, on: '2026-12-18' }] } : plant));
  await openHome(page, { ...HOME, plants: sick }, NOW);
  await openPlant(page, 'Snake plant');
  await button(page, /Watered, it was dry/).click();
  await button(page, 'Delete this check').click();
  await button(page, 'Keep it').click();
  expect((await plantIn(page, 'Snake plant')).checks).toHaveLength(1);
  await button(page, 'Delete this check').click();
  await button(page, 'Delete').click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect((await plantIn(page, 'Snake plant')).checks ?? []).toEqual([]);

  for (const [end, words] of [['Stop this plan', 'The plan is stopped.'], ['It recovered', 'It recovered. The plan is over.']]) {
    await button(page, end).click();
    await expect(page.locator('.noted')).toContainText(words);
    await expect(page.locator('.noted')).toBeFocused();
    await expect(page.locator('.noted')).toBeInViewport();
    expect((await plantIn(page, 'Snake plant')).rescues![0].end).toBeTruthy();
    await button(page, 'Undo').click();
    await expect(button(page, end)).toBeVisible();
    expect((await plantIn(page, 'Snake plant')).rescues![0].end).toBeUndefined();
  }
});

test('14: a new spot without a name is not left out silently', async ({ page }) => {
  await openHome(page, HOME, NOW);
  await button(page, 'Add a plant').click();
  await page.getByRole('searchbox').fill('monstera');
  await sheet(page).locator('.row').first().click();
  await button(page, 'New spot').click();
  await button(page, 'Save').click();
  await expect(page.getByText('The spot needs a name')).toBeVisible();
  await expect(page.getByText('The spot needs a name')).toBeInViewport();
  await page.getByLabel('Name of the spot').fill('Hall');
  await expect(page.getByText('The spot needs a name')).toHaveCount(0);
  await button(page, 'Save').click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect((await garden(page)).spots.at(-1)).toMatchObject({ name: 'Hall' });
});

test('16: a photo that is gone says so', async ({ page }) => {
  const plants = HOME.plants.map((plant) => (plant.id === 'monstera' ? { ...plant, photos: [{ id: 'aaaaaaaaaaaaaaaa', on: '2026-12-01' }] } : plant));
  await openHome(page, { ...HOME, plants }, NOW);
  await openPlant(page, 'Monstera');
  await page.locator('.shot', { hasText: 'Missing' }).click();
  await expect(sheet(page)).toContainText('This photo is no longer on your iPhone.');
  await expect(button(page, 'Use as the main photo')).toHaveCount(0);
  await expectFits(page, 'photo-gone');
  await button(page, 'Delete this photo').click();
  await button(page, 'Delete').click();
  await expect(page.locator('.shot', { hasText: 'Missing' })).toHaveCount(0);
});

test('17: a new day begins at midnight, also while you look', async ({ page }) => {
  await openHome(page, HOME, '2026-12-22T23:55:00+01:00');
  await button(page, 'Not yet').click();
  await expect(page.locator('.noted')).toBeVisible();
  await expect(page.getByText('Tuesday 22 December')).toBeVisible();
  await page.clock.runFor(6 * 60_000);
  await expect(page.getByText('Wednesday 23 December')).toBeVisible();
  await expect(page.locator('.noted')).toHaveCount(0);
});

test('18: the signs you chose are still chosen after a look elsewhere', async ({ page }) => {
  await openHome(page, HOME, NOW);
  await openPlant(page, 'Snake plant');
  await row(page, 'Something is wrong').click();
  await button(page, 'Yellow leaves').click();
  await button(page, 'Wet').click();
  await tab(page, 'Library').click();
  await tab(page, 'Plants').click();
  for (const sign of ['Yellow leaves', 'Wet']) await expect(button(page, sign)).toHaveAttribute('aria-pressed', 'true');
  await button(page, 'Find the cause').click();
  await expect(page.getByText('Too much water').first()).toBeVisible();
  await page.getByRole('button', { name: /^(Back|Snake plant)$/ }).first().click();
  await row(page, 'Something is wrong').click();
  await expect(button(page, 'Yellow leaves')).toHaveAttribute('aria-pressed', 'false'); // Back means you are done
  // Nor does a plan you started leave its signs behind.
  await button(page, 'Yellow leaves').click();
  await button(page, 'Find the cause').click();
  await button(page, 'Start the rescue plan').first().click();
  await expect(title(page)).toHaveText('Snake plant');
  await tab(page, 'Library').click();
  await tab(page, 'Plants').click();
  await expect(page.locator('[aria-pressed=true]')).toHaveCount(0);
});

test('20: damaged settings are asked again, and a light reading does not wait for them', async ({ page }) => {
  await settings(page, { reminder: '{"on":tr', 'light-log': '[{"at"' });
  await openHome(page, HOME, NOW);
  await expect(button(page, 'Remind me')).toBeVisible();
  await tab(page, 'Light').click();
  await button(page, 'Measure light').click();
  await page.clock.runFor(10_000);
  await expect(page.getByText('An estimate, taken at')).toBeVisible();
});

test('23: the reminder names a few plants, not sixty', async ({ page }) => {
  await pretend(page, 'granted');
  const plants = Array.from({ length: 60 }, (_, i): Plant => ({ id: `p${i}`, name: `Plant ${i + 1}`, status: 'home', photos: [] }));
  await openHome(page, { spots: [], plants }, NOW);
  await button(page, 'Remind me').click();
  await row(page, 'Daily reminder').click();
  await expect(sheet(page)).toContainText('Plant 1, Plant 2, Plant 3 and 57 more.');
});
