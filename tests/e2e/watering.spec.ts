import { expect, test, type Page } from '@playwright/test';
import type { Garden } from '../../src/engine/plants.ts';
import { HOME, openHome } from './garden.ts';
import { expectFits, lowContrast, open, tab, tapTwice } from './helpers.ts';
import { files, fill, pretend, shown } from './phone.ts';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const title = (page: Page) => page.getByRole('heading', { level: 1 });
const row = (page: Page, name: string) => page.locator('main .row', { hasText: new RegExp(`^${name}`) });
const under = (page: Page, label: string) => page.locator('h2.label', { hasText: label }).locator('xpath=following-sibling::*[1]');
const only = (...names: string[]): Garden => ({ ...HOME, plants: HOME.plants.filter(({ name }) => names.includes(name)) });
/** The checks of a plant, as the phone has them. */
async function saved(page: Page, name: string) {
  const newest = Object.entries(await files(page))
    .filter(([path]) => path.includes('garden-'))
    .map(([, content]) => JSON.parse(content) as { number: number; data: Garden })
    .sort((a, b) => b.number - a.number)[0];
  return newest.data.plants.find((plant) => plant.name === name)!.checks?.map(({ on, found }) => `${found} ${on.slice(5)}`);
}

test('goes from plant to plant, says when each is next, and still knows after a restart', async ({ page }) => {
  await openHome(page);
  await expect(title(page)).toHaveText('3 plants to check');
  await expect(page.getByText('Balcony, first check')).toBeVisible();
  await button(page, 'Yes, I refilled it').click();

  await expect(title(page)).toHaveText('2 plants to check');
  await expect(page.getByRole('status')).toContainText('Olive: Watered. Next check on 19 January.');
  await expect(row(page, 'Rattlesnake plant')).toBeFocused();
  await expect(page.getByText('Touch the soil. Does the top feel dry?')).toBeVisible();
  await button(page, 'Still moist').click();
  await expect(page.getByRole('status')).toContainText('Rattlesnake plant: Still moist. Next check on Thursday.');
  await expect(page.getByText('Push a finger 5 cm in. Is it dry?')).toBeVisible();
  await button(page, 'It was bone dry').click();
  await expect(title(page)).toHaveText('All done for today');
  await expect(title(page)).toBeFocused();

  await page.reload();
  await expect(title(page)).toHaveText('All done for today');
  await expect(under(page, 'Done today').getByRole('listitem')).toHaveCount(3);
  expect([await saved(page, 'Olive'), (await saved(page, 'Rattlesnake plant'))!.at(-1), (await saved(page, 'Monstera'))!.at(-1)]).toEqual([['dry 12-22'], 'moist 12-22', 'parched 12-22']);
});

test('a double tap answers for one plant only, and Undo takes it back', async ({ page }) => {
  await openHome(page);
  const yes = page.locator('.ask .primary');
  await expect(yes).toBeEnabled();
  await yes.evaluate((first: HTMLElement) => {
    first.click();
    first.click();
    // The button that takes its place a moment later is tapped as soon as it is there.
    const again = setInterval(() => {
      const next = document.querySelector<HTMLElement>('.ask .primary');
      if (!next || next === first) return;
      next.click();
      clearInterval(again);
    }, 5);
  });
  await expect(title(page)).toHaveText('2 plants to check');
  await expect(yes).toBeEnabled();
  await expect(title(page)).toHaveText('2 plants to check');
  expect(await saved(page, 'Olive')).toEqual(['dry 12-22']);

  await button(page, 'Undo').click();
  await expect(title(page)).toHaveText('3 plants to check');
  await expect(page.getByText('Look at its water tank. Is it empty?')).toBeVisible();
  await expect(button(page, 'Undo')).toHaveCount(0);
});

// What moves up under the thumb is each time something else: a plant, a question, or Undo.
for (const [names, answer, left] of [
  [['Monstera', 'Snake plant'], 'Dry, I watered it', 'All done for today'],
  [['Monstera', 'Snake plant'], 'Still moist', 'All done for today'],
  [['Rattlesnake plant', 'Bob'], 'It was bone dry', 'All done for today'],
  [['Monstera', 'Rattlesnake plant', 'Snake plant'], 'Still moist', '1 plant to check'],
] as const) {
  test(`the second tap of a double tap on "${answer}" opens nothing and takes nothing back: ${names.join(', ')}`, async ({ page }) => {
    await openHome(page, only(...names));
    await expect(button(page, answer)).toHaveAttribute('aria-disabled', 'false');
    await tapTwice(page, button(page, answer));
    await page.waitForTimeout(300); // long enough for a page or a sheet to open
    await expect(title(page)).toHaveText(left);
    await expect(button(page, 'Undo')).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });
}

test('any plant in the list can be next, and a watering you forgot to note can be added', async ({ page }) => {
  await openHome(page);
  await row(page, 'Monstera').click();
  await expect(page.getByText('Push a finger 5 cm in. Is it dry?')).toBeVisible();
  await button(page, 'On another day').click();
  await expect(page.getByLabel('When?')).toHaveValue('2026-12-21');
  await page.getByLabel('When?').fill('2026-12-19');
  await button(page, 'I watered it without checking').click();
  await button(page, 'Save').click();
  await expect(title(page)).toHaveText('2 plants to check');
  expect((await saved(page, 'Monstera'))!.at(-1)).toBe('unseen 12-19');
  await expect(page.getByRole('status')).toContainText('Monstera: Watered. Next check on 29 December.');
});

test('when nothing can be saved, the plant stays on the list', async ({ page }) => {
  await openHome(page);
  await expect(title(page)).toHaveText('3 plants to check');
  await fill(page, true);
  await button(page, 'Yes, I refilled it').click();
  await expect(page.getByRole('alert')).toContainText('Flora could not save this');
  await expect(title(page)).toHaveText('3 plants to check');
  await fill(page, false);
  await button(page, 'Yes, I refilled it').click();
  await expect(title(page)).toHaveText('2 plants to check');
});

test('the plant page explains the day, and its history can be corrected', async ({ page }) => {
  await openHome(page);
  await row(page, 'Snake plant').click();
  await expect(title(page)).toHaveText('Snake plant');
  const next = under(page, 'Next check');
  await expect(next).toContainText('Friday');
  await expect(next.getByRole('listitem')).toHaveText(['Snake plant, in the light it likes18 days', 'December, short days+5', 'Heated rooms, dry air−2']);
  await expect(next).toContainText('About every 21 days');
  await button(page, 'Check it now').click();
  await button(page, 'Dry, I watered it').click();
  await expect(next).toContainText('Learned from your checks');
  await expect(next.locator('.big')).toBeFocused();

  await under(page, 'Watering').getByRole('button').first().click();
  await button(page, 'Delete this check').click();
  await button(page, 'Delete').click();
  await expect(next).toContainText('Friday');
  await under(page, 'Watering').getByRole('button').first().click();
  await button(page, 'Still moist, no water').click();
  await button(page, 'Save').click();
  await expect(next).toContainText('Today');
  await expect(next).toContainText('Flora looks more often until it knows when you watered it.');

  await button(page, 'Back').click();
  await expect(title(page)).toHaveText('4 plants to check');
});

test('a plant from an older Flora, and one that is new, are checked today', async ({ page }) => {
  await openHome(page, only('Olive'));
  await expect(title(page)).toHaveText('1 plant to check');
  await open(page);
  await expect(page.getByText('1 plant to check')).toBeVisible();
});

test('without plants it offers to add one', async ({ page }) => {
  await open(page);
  await button(page, 'Add a plant').first().click();
  await expect(page.getByRole('dialog').getByRole('searchbox')).toBeFocused();
});

test('a reminder comes at nine with the plants of that day, and tapping it opens Today', async ({ page }) => {
  await pretend(page, 'granted');
  await openHome(page, only('Snake plant', 'Rattlesnake plant'));
  await button(page, 'Still moist').click(); // the rattlesnake plant is next on Thursday, the snake plant on Friday
  await button(page, 'Remind me').click();
  await row(page, 'Daily reminder').click();
  await expect(page.getByRole('dialog')).toContainText('Next one on Thursday at 09:00: Rattlesnake plant.');
  await button(page, 'Done').click();
  await tab(page, 'Library').click();
  await page.clock.fastForward('43:00:00'); // Thursday, 07:40
  expect(await shown(page)).toEqual([]);
  await page.clock.fastForward('02:00:00');
  await expect.poll(() => shown(page)).toEqual(['1 plant to check | Rattlesnake plant']);
  await page.clock.fastForward('24:00:00');
  await expect.poll(() => shown(page)).toEqual(['1 plant to check | Rattlesnake plant', '2 plants to check | Rattlesnake plant and Snake plant']);
  await page.evaluate(() => (window as unknown as { tap: () => void }).tap());
  await expect(tab(page, 'Today')).toHaveAttribute('aria-current', 'page');
});

test('answering, another time and switching off all change what is planned', async ({ page }) => {
  await pretend(page, 'granted');
  await openHome(page, only('Rattlesnake plant'), '2026-12-22T07:00:00');
  await button(page, 'Remind me').click();
  await row(page, 'Daily reminder').click();
  await page.getByLabel('At', { exact: true }).fill('08:15');
  await expect(page.getByRole('dialog')).toContainText('Next one today at 08:15: Rattlesnake plant.');
  await button(page, 'Done').click();
  await button(page, 'Dry, I watered it').click(); // so nothing at 08:15
  await expect(title(page)).toHaveText('All done for today');
  await page.clock.fastForward('10:00:00');
  expect(await shown(page)).toEqual([]);
  await expect(row(page, 'Daily reminder')).toContainText('On, at 08:15');
  await row(page, 'Daily reminder').click();
  await button(page, 'Off').click();
  await button(page, 'Done').click();
  await expect(row(page, 'Daily reminder')).toContainText('Off');
  await page.clock.fastForward(20 * 24 * 3_600_000);
  expect(await shown(page)).toEqual([]);
  await page.reload();
  await expect(row(page, 'Daily reminder')).toContainText('Off');
});

test('says where to allow notifications when they are refused', async ({ page }) => {
  await pretend(page, 'denied');
  await openHome(page);
  await button(page, 'Remind me').click();
  await expect(row(page, 'Daily reminder')).toContainText('Not allowed in iPhone Settings');
  await row(page, 'Daily reminder').click();
  await expect(page.getByRole('alert')).toContainText('turn on Notifications');
});

test('every new screen fits and is readable', async ({ page }) => {
  await pretend(page, 'denied');
  await openHome(page);
  const poor: string[] = [];
  async function look(name: string) {
    await expectFits(page, name);
    poor.push(...(await page.evaluate(lowContrast, name)));
  }
  await button(page, 'Yes, I refilled it').click();
  await expect(title(page)).toHaveText('2 plants to check');
  await look('Today');
  await button(page, 'On another day').click();
  await look('Another day');
  await button(page, 'Cancel').click();
  await button(page, 'Remind me').click();
  await row(page, 'Daily reminder').click();
  await expect(page.getByRole('dialog').getByRole('heading')).toBeFocused(); // on a button, iPhones draw a ring
  await look('Reminder');
  await button(page, 'Done').click();
  await row(page, 'Monstera').click();
  await row(page, 'Monstera').click();
  await expect(title(page)).toHaveText('Monstera');
  await look('Plant');
  expect(poor).toEqual([]);
});
