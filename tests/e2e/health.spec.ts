import { expect, test, type Page } from '@playwright/test';
import type { Garden, Plant } from '../../src/engine/plants.ts';
import { HOME, openHome } from './garden.ts';
import { expectFits, lowContrast, tab, tapTwice } from './helpers.ts';
import { files, fill, pretend, shown } from './phone.ts';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const title = (page: Page) => page.getByRole('heading', { level: 1 });
const row = (page: Page, name: string) => page.locator('main .row', { hasText: new RegExp(`^${name}`) });
const checked = [{ id: 'c', on: '2026-12-22', found: 'dry' as const }];
/** One plant whose soil needs no look today. */
const only = (more: Partial<Plant> = {}): Garden => ({
  ...HOME,
  plants: [{ id: 'monstera', name: 'Monstera', species: 'Monstera deliciosa', guide: 'monstera-deliciosa', status: 'home', spot: 'living', potSize: 'medium', photos: [], checks: checked, ...more }],
});
const plan = (more: object = {}) => ({ id: 'r', cause: 'mites' as const, on: '2026-12-12', ...more });
async function saved(page: Page): Promise<Plant> {
  const newest = Object.entries(await files(page))
    .filter(([path]) => path.includes('garden-'))
    .map(([, content]) => JSON.parse(content) as { number: number; data: Garden })
    .sort((a, b) => b.number - a.number)[0];
  return newest.data.plants[0];
}
async function openPlant(page: Page) {
  await tab(page, 'Plants').click();
  await row(page, 'Monstera').click();
}

test('from what you see to the cause, a plan, and recovery', async ({ page }) => {
  await openHome(page, only());
  await openPlant(page);
  await row(page, 'Something is wrong').click();
  await expect(title(page)).toHaveText('What is wrong with Monstera?');
  await expect(button(page, 'Find the cause')).toBeDisabled();

  // Without the soil, too much and too little water look alike.
  await button(page, 'Hanging, limp leaves').click();
  await button(page, 'Yellow leaves').click();
  await button(page, 'Find the cause').click();
  await expect(page.getByRole('heading', { name: 'It may be' })).toBeFocused();
  await expect(page.getByText('Feel the soil and choose how it is')).toBeVisible();

  await button(page, 'Dry').click();
  await expect(page.getByRole('heading', { name: 'It may be' })).toHaveCount(0);
  await button(page, 'Find the cause').click();
  await expect(page.getByRole('heading', { name: 'Most likely' })).toBeFocused();
  await expect(page.locator('main .big')).toHaveText('Too little water');
  // The page scrolls to the answer, and Back must not lie on it.
  const back = (await page.getByRole('button', { name: 'Back' }).boundingBox())!;
  const answer = (await page.getByRole('heading', { name: 'Most likely' }).boundingBox())!;
  expect(answer.y).toBeGreaterThanOrEqual(back.y + back.height);
  expect(answer.y).toBeLessThan(page.viewportSize()!.height / 2);
  await button(page, 'Wet').click();
  await button(page, 'Find the cause').click();
  await expect(page.locator('main .big')).toHaveText('Too much water');
  await expect(page.getByText('You see: hanging, limp leaves and yellow leaves. The soil is wet.')).toBeVisible();

  await page.locator('.card', { has: page.locator('.big') }).getByRole('button', { name: 'Start the rescue plan' }).click();
  await expect(page.getByRole('heading', { name: 'Rescue plan' })).toBeFocused();
  const step = page.getByRole('checkbox', { name: /^Do not water it/ });
  await step.click();
  await expect(step).toBeChecked();
  await button(page, 'Done').click();
  await expect(title(page)).toHaveText('Monstera');
  await expect(page.getByText('Needs help')).toBeVisible();
  await expect(page.getByRole('checkbox', { name: /^Do not water it/ })).toBeChecked();
  expect((await saved(page)).rescues).toMatchObject([{ cause: 'wet', on: '2026-12-22', done: ['stop'] }]);

  await button(page, 'It recovered').click();
  await expect(page.getByText(/^Recovered, /)).toBeVisible();
  await expect(row(page, 'Something is wrong')).toBeVisible();
  await page.reload();
  expect((await saved(page)).rescues![0].end).toEqual({ on: '2026-12-22', how: 'recovered' });
});

test('Today asks how a plant with a plan is doing, once for a double tap, and Undo takes it back', async ({ page }) => {
  await openHome(page, only({ rescues: [plan({ looks: [{ on: '2026-12-12', how: 'same' }] })] }));
  await expect(title(page)).toHaveText('1 plant to check');
  const better = button(page, 'Better');
  await expect(better).toHaveAttribute('aria-disabled', 'false');
  await tapTwice(page, better);
  await expect(page.locator('.noted')).toContainText('Monstera: Better. Keep going.');
  await expect(title(page)).toHaveText('All done for today');
  expect((await saved(page)).rescues![0].looks).toEqual([{ on: '2026-12-12', how: 'same' }, { on: '2026-12-22', how: 'better' }]);
  await button(page, 'Undo').click();
  await expect(title(page)).toHaveText('1 plant to check');
  expect((await saved(page)).rescues![0].looks).toHaveLength(1);
  await expect(better).toHaveAttribute('aria-disabled', 'false');
  await better.click();
  await expect(page.locator('[data-noted]')).toBeFocused();
});

test('Today shows only the last answer, whether it was about the soil or the plant', async ({ page }) => {
  const garden = only({ checks: [{ id: 'c', on: '2026-12-01', found: 'dry' }], rescues: [plan()] });
  garden.plants.push({ id: 'new', name: 'Newcomer', status: 'home', photos: [], gotOn: '2026-12-19', checks: checked });
  await openHome(page, garden);
  await expect(title(page)).toHaveText('2 plants to check');
  await button(page, 'Still moist').click();
  await expect(page.locator('.noted')).toContainText('Monstera: Still moist.');
  await button(page, 'Better').click();
  await expect(page.locator('.noted')).toHaveCount(1);
  await expect(page.locator('.noted')).toContainText('Monstera: Better.');
  await expect(page.locator('[data-visit]')).toBeFocused(); // the newcomer is next
  await button(page, 'It looks fine').click();
  await expect(page.locator('.noted')).toHaveCount(1);
  await expect(title(page)).toHaveText('All done for today');
});

test('a plan that does not help leads back to the symptom check, and a new one takes its place', async ({ page }) => {
  await openHome(page, only({ rescues: [plan()] }));
  await openPlant(page);
  await expect(button(page, 'Worse')).toHaveAttribute('aria-disabled', 'false');
  await button(page, 'Worse').click();
  await expect(page.getByText('It is not getting better')).toBeVisible();
  await button(page, 'Check what is wrong again').click();
  await button(page, 'White, cottony fluff').click();
  await button(page, 'Find the cause').click();
  await expect(page.getByText('A new plan takes the place of the one for “Spider mites”.')).toBeVisible();
  await button(page, 'Start the rescue plan').click();
  await button(page, 'Done').click();
  await expect(page.locator('main .big', { hasText: 'Mealybugs' })).toBeVisible();
  await expect(page.locator('main .row', { hasText: 'Spider mites' })).toContainText('Stopped');
});

test('a new plant is looked at on day 3, and again on day 7', async ({ page }) => {
  await openHome(page, only({ gotOn: '2026-12-19' }));
  await expect(title(page)).toHaveText('1 plant to check');
  await expect(page.getByText('3 days at home')).toBeVisible();
  await button(page, 'It looks fine').click();
  await expect(page.locator('.noted')).toContainText('Monstera: It looks fine.');
  await page.clock.setFixedTime(new Date('2026-12-26T12:40:00'));
  await page.reload();
  await expect(page.getByText('Look under its leaves for insects, webs and white fluff.')).toBeVisible();
  await button(page, 'Something is wrong').click();
  await expect(title(page)).toHaveText('What is wrong with Monstera?');
});

test('a plant that just came home gets its check-ins', async ({ page }) => {
  await openHome(page, only());
  await tab(page, 'Plants').click();
  await page.getByRole('button', { name: 'Add a plant' }).first().click();
  await page.getByRole('searchbox').fill('zz plant');
  await page.locator('dialog .row').first().click();
  await button(page, 'It just came home').click();
  await button(page, 'Save').click();
  await expect(page.locator('dialog')).toHaveCount(0);
  const newest = Object.values(await files(page)).filter((content) => content.includes('"gotOn":"2026-12-22"'));
  expect(newest.length).toBeGreaterThan(0);
});

test('a plant that died keeps the cause, and two of a kind show a pattern', async ({ page }) => {
  const garden = only({ rescues: [plan({ cause: 'wet' })] });
  garden.plants.push({ id: 'fern', name: 'Fern', status: 'past', photos: [], end: { why: 'died', on: '2026-11-02', cause: 'wet' } });
  await openHome(page, garden);
  await openPlant(page);
  await button(page, 'It died').click();
  await expect(page.locator('dialog').getByRole('button', { name: 'Too much water' })).toHaveAttribute('aria-pressed', 'true');
  await button(page, 'Save').click();
  await expect(page.getByText(/on 22 December.*too much water/)).toBeVisible();
  await expect(page.locator('main .row', { hasText: 'Too much water' })).toContainText('Did not make it');
  await page.getByRole('button', { name: /^Back/ }).click();
  await page.getByRole('button', { name: /^Past/ }).click();
  await expect(page.getByText('2 of the 2 that died: too much water')).toBeVisible();
});

test('when nothing can be saved, no plan starts', async ({ page }) => {
  await openHome(page, only());
  await openPlant(page);
  await row(page, 'Something is wrong').click();
  await button(page, 'White powder').click();
  await button(page, 'Find the cause').click();
  await fill(page, true);
  await button(page, 'Start the rescue plan').click();
  await expect(page.getByRole('alert')).toContainText('Flora could not save this');
  await expect(title(page)).toHaveText('What is wrong with Monstera?');
});

test('the daily reminder counts these visits too', async ({ page }) => {
  await pretend(page, 'granted');
  await openHome(page, only({ rescues: [plan({ on: '2026-12-13' })] }));
  await button(page, 'Remind me').click();
  await row(page, 'Daily reminder').click();
  await expect(page.getByRole('dialog')).toContainText('Next one tomorrow at 09:00: Monstera.');
  await button(page, 'Done').click();
  await page.clock.fastForward('21:00:00');
  await expect.poll(() => shown(page)).toEqual(['1 plant to check | Monstera']);
});

const looker = (page: Page) => async (name: string) => {
  await expectFits(page, name);
  expect(await page.evaluate(lowContrast, name)).toEqual([]);
  if (process.env.OUT) await page.screenshot({ path: `${process.env.OUT}/${name}-${test.info().project.name}.png`, fullPage: true });
};

test('the check-in, the forms and the pattern fit and can be read', async ({ page }) => {
  const garden = only({ gotOn: '2026-12-15', rescues: [plan({ cause: 'wet', on: '2026-12-19' })] });
  garden.plants.push({ id: 'new', name: 'Newcomer', status: 'home', photos: [], gotOn: '2026-12-15', checks: checked });
  garden.plants.push({ id: 'fern', name: 'Fern', status: 'past', photos: [], end: { why: 'died', on: '2026-11-02', cause: 'wet' } });
  garden.plants.push({ id: 'ivy', name: 'Ivy', status: 'past', photos: [], end: { why: 'died', on: '2026-10-02', cause: 'dry' } });
  const look = looker(page);
  await openHome(page, garden);
  await button(page, 'It looks fine').click();
  await expect(page.locator('.noted')).toBeVisible();
  await button(page, 'Undo').click();
  await expect(button(page, 'It looks fine')).toBeVisible();
  await look('check-in');
  await openPlant(page);
  await button(page, 'It died').click();
  await expect(page.getByText('What was the likely cause?')).toBeVisible();
  await look('died');
  await button(page, 'Save').click();
  await expect(page.locator('dialog')).toHaveCount(0);
  await page.getByRole('button', { name: /^Back/ }).click();
  await look('plants');
  await page.getByRole('button', { name: /^Past/ }).click();
  await expect(page.getByText('2 of the 3 that died: too much water')).toBeVisible();
  await look('past');
});

test('every new screen fits and can be read', async ({ page }) => {
  await openHome(page, only({ rescues: [plan({ cause: 'wet', done: ['stop'], looks: [{ on: '2026-12-14', how: 'better' }, { on: '2026-12-17', how: 'better' }] }), plan({ id: 'old', end: { on: '2026-12-13', how: 'recovered' } })] }));
  const look = looker(page);
  await expect(page.getByText('How is it doing now?')).toBeVisible();
  await look('visit');
  await openPlant(page);
  await look('plan');
  await button(page, 'Stop this plan').click();
  await row(page, 'Something is wrong').click();
  await look('signs');
  await button(page, 'Yellow leaves').click();
  await button(page, 'Brown tips or edges').click();
  await button(page, 'Moist').click();
  await button(page, 'Find the cause').click();
  await expect(page.getByRole('heading', { name: 'It may be' })).toBeFocused();
  await look('maybe');
  await button(page, 'Wet').click();
  await button(page, 'Find the cause').click();
  await expect(page.getByRole('heading', { name: 'Most likely' })).toBeFocused();
  await look('likely');
  await button(page, 'Start the rescue plan').first().click();
  await expect(page.getByRole('heading', { name: 'Rescue plan' })).toBeFocused();
  await look('started');
});
