import { expect, test, type Page } from '@playwright/test';
import type { Garden } from '../../src/engine/plants.ts';
import { HOME, openHome } from './garden.ts';
import { expectFits, lowContrast, open, tab } from './helpers.ts';
import { files, fill } from './phone.ts';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const title = (page: Page) => page.getByRole('heading', { level: 1 });
const row = (page: Page, name: string) => page.locator('main .row', { hasText: new RegExp(`^${name}`) });
const under = (page: Page, label: string) => page.locator('h2.label', { hasText: label }).locator('xpath=following-sibling::*[1]');
const place = (page: Page, name: string) => page.getByLabel('Pretend place').selectOption(name);
async function measure(page: Page, name = 'Measure light') {
  await button(page, name).click();
  await expect(page.getByRole('dialog', { name: 'Measuring light' })).toBeVisible();
  await page.clock.runFor(10_000);
  await expect(page.getByText('An estimate, taken at')).toBeVisible();
}
/** The spots, as the phone has them. */
async function spots(page: Page) {
  const newest = Object.entries(await files(page))
    .filter(([path]) => path.includes('garden-'))
    .map(([, content]) => JSON.parse(content) as { number: number; data: Garden })
    .sort((a, b) => b.number - a.number)[0];
  return newest.data.spots;
}
const measured = (at: string, lux: number): Garden => ({ ...HOME, spots: HOME.spots.map((spot) => (spot.id === 'living' ? { ...spot, readings: [{ id: 'r', at, lux }] } : spot)) });

test('a reading says who would live there, is saved to a spot, and is still there after a restart', async ({ page }) => {
  await openHome(page);
  await tab(page, 'Light').click();
  await place(page, 'Living room, cloudy');
  await measure(page);
  await expect(page.getByText('Medium light', { exact: true })).toBeVisible();
  await expect(page.getByText('It has not been compared with a lux meter yet')).toBeVisible();
  const would = under(page, 'Who would live here');
  await expect(would.getByRole('listitem').first()).toHaveText('HoyaOn your wishlistGood');
  await expect(would.getByRole('listitem').last()).toHaveText('OliveNow in BalconyToo dark');

  await button(page, 'Save reading').click();
  await expect(page.getByRole('alert')).toContainText('Which spot was it?');
  await button(page, 'Living room').click();
  await expect(under(page, 'Plants here').getByRole('listitem')).toHaveCount(2);
  await button(page, 'Save reading').click();
  await expect(title(page)).toHaveText('Living room');
  await expect(title(page)).toBeFocused();
  await expect(page.getByText('Measured on 22 December')).toBeVisible();

  await page.reload();
  await tab(page, 'Light').click();
  await expect(row(page, 'Living room')).toContainText(/1,[89]00 lx, medium light\. 2 plants\./);
  await expect(row(page, 'Bathroom')).toContainText('Not measured yet. 1 plant.');
});

test('the light of its spot changes when a plant needs a look, and says so', async ({ page }) => {
  await openHome(page);
  await row(page, 'Snake plant').click();
  const next = under(page, 'Next check');
  await expect(next).toContainText('Friday');
  await button(page, 'Measure its light').click();
  await expect(title(page)).toHaveText('Living room');
  await place(page, 'Hallway without a window');
  await measure(page);
  await button(page, 'Save reading').click();
  await expect(title(page)).toHaveText('Living room');
  await expect(under(page, 'Who would live here')).toContainText('Too dark for any plant');
  await expect(under(page, 'Plants here')).toContainText('Too dark');

  await button(page, 'Back').click(); // to the plant it was opened from
  await expect(title(page)).toHaveText('Snake plant');
  await expect(next).not.toContainText('Friday');
  await expect(next).toContainText('A dark spot');
  await expect(under(page, 'Light')).toContainText('Too dark');
});

test('a first spot is made on the way, and typing one you have means that one', async ({ page }) => {
  await open(page);
  await tab(page, 'Light').click();
  await measure(page);
  await button(page, 'Save reading').click();
  await expect(page.getByRole('alert')).toContainText('Which spot was it?');
  await page.getByLabel('Where was this?').fill('Kitchen shelf');
  await button(page, 'Save reading').click();
  await expect(title(page)).toHaveText('Kitchen shelf');
  await button(page, 'Back').click();
  await measure(page);
  await button(page, 'New spot').click();
  await page.getByLabel('Name of the spot').fill('kitchen shelf ');
  await button(page, 'Save reading').click();
  await expect(title(page)).toHaveText('Kitchen shelf');
  await expect.poll(async () => (await spots(page)).map(({ name, readings }) => [name, readings!.length])).toEqual([['Kitchen shelf', 2]]);
});

test('trying again replaces the reading, and it can be thrown away', async ({ page }) => {
  await openHome(page);
  await tab(page, 'Light').click();
  await place(page, 'Living room, cloudy');
  await measure(page);
  await button(page, 'Try again').click();
  await button(page, 'Cancel').click();
  await expect(page.getByText('Medium light', { exact: true })).toBeVisible(); // the first one is still there
  await button(page, 'Throw this reading away').click();
  await expect(title(page)).toHaveText('Light');
  expect((await spots(page)).some(({ readings }) => readings)).toBe(false);
});

test('a reading from another season no longer counts, and a wrong one can go', async ({ page }) => {
  await openHome(page, measured('2026-07-14T11:00:00.000Z', 700));
  await row(page, 'Snake plant').click();
  await expect(under(page, 'Next check')).not.toContainText('where it stands');
  await expect(under(page, 'Light')).toContainText('Measured in July. Measure again for winter.');
  await tab(page, 'Light').click();
  await expect(row(page, 'Living room')).toContainText('Measured in July. Measure again for winter.');
  await row(page, 'Living room').click();
  await expect(page.getByText('Measured on 14 July')).toBeVisible();
  await expect(page.getByText('Plants here')).toHaveCount(0); // it would judge them by summer light
  await page.getByRole('button', { name: /^Delete the reading of 14 July 2026/ }).click();
  await button(page, 'Delete').click();
  await expect(page.getByText('Not measured yet')).toBeVisible();
  expect((await spots(page)).find(({ id }) => id === 'living')!.readings).toEqual([]);
});

test('says when the sun is too low, and when the camera is not allowed', async ({ page }) => {
  await openHome(page, HOME, '2026-12-22T19:30:00');
  await tab(page, 'Light').click();
  await expect(page.getByText('It is dark outside. Measure by day')).toBeVisible();
  await measure(page);
  await expect(page.getByText('It was dark outside, so by day')).toBeVisible();
  await button(page, 'Throw this reading away').click();
  await place(page, 'Camera not allowed');
  await button(page, 'Measure light').click();
  await expect(page.getByRole('alert')).toContainText('The camera is not allowed');
});

test('a reading that cannot be saved stays on the screen', async ({ page }) => {
  await openHome(page);
  await tab(page, 'Light').click();
  await measure(page);
  await button(page, 'Bathroom').click();
  await fill(page, true);
  await button(page, 'Save reading').click();
  await expect(page.getByRole('alert')).toContainText('Flora could not save this');
  await fill(page, false);
  await button(page, 'Save reading').click();
  await expect(title(page)).toHaveText('Bathroom');
});

test('a spot can be renamed without losing its readings, and deleted from its own page', async ({ page }) => {
  await openHome(page, measured('2026-12-14T11:00:00.000Z', 700));
  await tab(page, 'Light').click();
  await row(page, 'Living room').click();
  await button(page, 'Edit the spot Living room').click();
  await page.getByLabel('Name of the spot').fill('Lounge');
  await button(page, 'Save').click();
  await expect(title(page)).toHaveText('Lounge');
  await expect(page.getByText('Measured on 14 December')).toBeVisible();
  await button(page, 'Edit the spot Lounge').click();
  await button(page, 'Delete this spot').click();
  await button(page, 'Delete').click();
  await expect(title(page)).toHaveText('Light');
  await expect(row(page, 'Lounge')).toHaveCount(0);
});

test('every new screen fits and is readable', async ({ page }) => {
  await openHome(page, measured('2026-12-14T11:00:00.000Z', 700));
  const poor: string[] = [];
  async function look(name: string) {
    await expectFits(page, name);
    poor.push(...(await page.evaluate(lowContrast, name)));
  }
  await tab(page, 'Light').click();
  await look('Light tab');
  await measure(page);
  await look('New reading');
  await button(page, 'Throw this reading away').click();
  await row(page, 'Living room').click();
  await look('Spot');
  await row(page, 'Monstera').click();
  await expect(title(page)).toHaveText('Monstera');
  await look('Plant with light');
  expect(poor).toEqual([]);
});
