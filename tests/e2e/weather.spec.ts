import { expect, test, type Page } from '@playwright/test';
import type { Garden } from '../../src/engine/plants.ts';
import { HOME, openHome } from './garden.ts';
import { expectFits, lowContrast, tab } from './helpers.ts';
import { fill, pretend, shown } from './phone.ts';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const title = (page: Page) => page.getByRole('heading', { level: 1 });
const row = (page: Page, name: string) => page.locator('main .row', { hasText: new RegExp(`^${name}`) });
/** A Monstera and an olive on the balcony, both watered eight days ago, and a snake plant inside. */
const OUTSIDE: Garden = {
  ...HOME,
  plants: HOME.plants
    .filter(({ name }) => ['Monstera', 'Olive', 'Snake plant'].includes(name))
    .map((plant) => (plant.name === 'Snake plant' ? plant : { ...plant, spot: 'balcony', potSize: 'medium', material: 'plastic', checks: [{ id: 'a', on: '2026-12-14', found: 'dry' }] })),
};
async function choose(page: Page, sky: string) {
  await row(page, 'Cold nights, heat and rain').click();
  await page.getByLabel('Pretend sky').selectOption({ label: sky });
  await page.getByLabel('Town').fill('mil');
  await button(page, 'Find').click();
  await button(page, 'Milan').click();
  await expect(page.getByRole('heading', { name: 'Milan' })).toBeVisible();
}
async function bothStay(page: Page) {
  await button(page, 'Some can stay out').click();
  for (const name of ['Monstera', 'Olive', 'Save']) await button(page, name).click();
}
const back = (page: Page) => page.getByRole('button', { name: /^(Back|Today)$/ }).first().click();

test('finds your town, shows the coming days, and still knows after a restart', async ({ page }) => {
  await openHome(page, OUTSIDE);
  await row(page, 'Cold nights, heat and rain').click();
  await expect(title(page)).toHaveText('Weather');
  await page.getByLabel('Town').fill('Atlantis');
  await button(page, 'Find').click();
  await expect(page.getByRole('status')).toContainText('No town found');
  await page.getByLabel('Town').fill('mil');
  await page.getByLabel('Town').press('Enter');
  await button(page, 'Milan').click();
  await expect(page.locator('.days').getByRole('listitem')).toHaveCount(7);
  await expect(page.locator('.days').getByRole('listitem').first()).toContainText('Up to 22°, night 12°');
  await expect(page.getByText('Too cold')).toHaveCount(0); // the guide says 16, but that is comfort
  await back(page);
  await expect(row(page, 'Milan')).toContainText('Up to 22° today, 12° tonight');
  await page.reload();
  await expect(row(page, 'Milan')).toContainText('Up to 22° today');
});

test('frost: says which plants, until you say they can stay out', async ({ page }) => {
  await openHome(page, OUTSIDE);
  await choose(page, 'Frost from tonight');
  await expect(page.locator('.days .verdict').first()).toHaveText('Too cold');
  await back(page);
  const card = page.getByRole('region', { name: '−3° tonight' });
  await expect(card).toContainText('Bring them in, or cover them');
  await expect(card.getByRole('listitem')).toHaveCount(2);
  await fill(page, true);
  await bothStay(page);
  await expect(page.getByRole('alert')).toContainText('Flora could not save this');
  await fill(page, false);
  await bothStay(page);
  await expect(card).toHaveCount(0);
  await expect(page.getByRole('alert')).toHaveCount(0);

  await tab(page, 'Plants').click();
  await row(page, 'Monstera').click();
  await expect(page.getByText('You said it can stay out down to −3°.')).toBeVisible();
  await button(page, 'Warn me earlier again').click();
  await expect(page.getByText('You said it can stay out')).toHaveCount(0);
  await tab(page, 'Today').click();
  await expect(card.getByRole('listitem')).toHaveCount(1);
  await expect(card).toContainText('Monstera');
});

test('the warning comes at six in the evening, and not when you switch it off', async ({ page }) => {
  await pretend(page, 'granted');
  await openHome(page, OUTSIDE, '2026-12-22T12:40:00+01:00');
  await choose(page, 'Frost from tonight');
  const warn = page.getByRole('group', { name: 'Warn me the evening before' });
  await warn.getByRole('button', { name: 'On' }).click();
  await expect(warn.getByRole('button', { name: 'On' })).toHaveAttribute('aria-pressed', 'true');
  await page.clock.fastForward('05:00:00'); // 17:40
  expect(await shown(page)).toEqual([]);
  await page.clock.fastForward('00:30:00');
  await expect.poll(() => shown(page)).toEqual(['−3° tonight | Too cold outside for Monstera and Olive.']);
  await warn.getByRole('button', { name: 'Off' }).click();
  await expect(warn.getByRole('button', { name: 'Off' })).toHaveAttribute('aria-pressed', 'true');
  await page.clock.fastForward(9 * 24 * 3_600_000);
  expect(await shown(page)).toHaveLength(1);
});

test('rain puts off a check where it reaches the pot, and says so', async ({ page }) => {
  await openHome(page, OUTSIDE);
  await choose(page, 'Rain two days ago');
  await back(page);
  await tab(page, 'Plants').click();
  await row(page, 'Monstera').click();
  await expect(page.locator('main')).not.toContainText('Changed by Flora');
  await tab(page, 'Today').click();
  await row(page, 'Milan').click();
  await page.getByRole('group', { name: 'Balcony: does rain reach the pots?' }).getByRole('button', { name: 'Yes' }).click();
  await tab(page, 'Plants').click();
  await expect(page.locator('main')).toContainText('Rain');
  await expect(page.locator('main')).toContainText('Changed by Flora');
});

test('heat: a warning for today or tomorrow', async ({ page }) => {
  await openHome(page, OUTSIDE);
  await choose(page, 'Heat from tomorrow');
  await back(page);
  await expect(page.getByRole('region', { name: '36° tomorrow' })).toContainText('give them shade');
});

test('without a connection the old forecast stays, and it says how old it is', async ({ page }) => {
  await openHome(page, OUTSIDE);
  await choose(page, 'Mild days');
  await page.getByLabel('Pretend sky').selectOption({ label: 'No connection' });
  await expect(page.getByRole('alert')).toContainText('No connection');
  await expect(page.locator('.days').getByRole('listitem')).toHaveCount(7);
  await page.clock.fastForward('24:00:00');
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); // back to Flora the next day
  await button(page, 'Try again').click();
  await expect(page.getByText('This forecast is from yesterday.')).toBeVisible();
  await page.getByLabel('Pretend sky').selectOption({ label: 'Mild days' });
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(page.getByText('This forecast is from')).toHaveCount(0);
});

test('when the location is not allowed, it says what to do instead', async ({ page }) => {
  await openHome(page, OUTSIDE);
  await row(page, 'Cold nights, heat and rain').click();
  await page.getByLabel('Pretend sky').selectOption({ label: 'Location not allowed' });
  await button(page, 'Use my location').click();
  await expect(page.getByRole('alert')).toContainText('Type your town instead');
  await page.getByLabel('Pretend sky').selectOption({ label: 'Mild days' });
  await button(page, 'Use my location').click();
  await expect(page.getByRole('heading', { name: 'Milan' })).toBeVisible();
});

test('no weather for someone without a spot outside', async ({ page }) => {
  await openHome(page, { ...HOME, spots: HOME.spots.filter(({ outdoors }) => !outdoors), plants: HOME.plants.filter(({ spot }) => spot !== 'balcony') });
  await expect(title(page)).toHaveText('2 plants to check');
  await expect(row(page, 'Cold nights, heat and rain')).toHaveCount(0);
});

test('every new screen fits and is readable', async ({ page }) => {
  await pretend(page, 'denied');
  await openHome(page, OUTSIDE);
  const poor: string[] = [];
  async function look(name: string) {
    await expectFits(page, name);
    poor.push(...(await page.evaluate(lowContrast, name)));
  }
  await row(page, 'Cold nights, heat and rain').click();
  await look('Weather, no place');
  await back(page);
  await choose(page, 'Frost from tonight');
  await page.getByRole('group', { name: 'Warn me the evening before' }).getByRole('button', { name: 'On' }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await look('Weather, frost');
  await back(page);
  await look('Today, frost');
  await bothStay(page);
  await row(page, 'Milan').click();
  await page.getByLabel('Pretend sky').selectOption({ label: 'Heat from tomorrow' });
  await expect(page.locator('.days')).toContainText('Up to 36°');
  await back(page);
  await look('Today, heat');
  await tab(page, 'Plants').click();
  await row(page, 'Monstera').click();
  await look('Plant, outside');
  expect(poor).toEqual([]);
});
