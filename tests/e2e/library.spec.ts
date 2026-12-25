import { expect, test, type Page } from '@playwright/test';
import { expectFits, lowContrast, open, tab } from './helpers.ts';

const search = (page: Page) => page.getByRole('searchbox', { name: 'Search plants' });
const heading = (page: Page) => page.getByRole('heading', { level: 1 });
const back = (page: Page) => page.getByRole('button', { name: 'Back' }).click();
const row = (page: Page, name: string | RegExp) => page.locator('.row', { hasText: name });

test.beforeEach(async ({ page }) => {
  await open(page);
  await tab(page, 'Library').click();
});

test('opens a guide with its photo, and Back returns to the same row', async ({ page }) => {
  await expect(page.getByRole('status')).toHaveText('52,000 plant names, 150 full care guides');
  const snake = row(page, 'Dracaena trifasciata');
  await snake.click();
  await expect(heading(page)).toHaveText('Snake plant');
  await expect(heading(page)).toBeFocused();
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await expect(page.getByText('Toxic to cats and dogs')).toBeVisible();
  await expect.poll(() => page.getByAltText('Photo of Snake plant').evaluate((photo: HTMLImageElement) => photo.naturalWidth)).toBeGreaterThan(500);
  await back(page);
  await expect(snake).toBeInViewport();
  await expect(snake).toBeFocused();
});

test('finds plants by everyday, older and scientific names', async ({ page }) => {
  for (const [query, found] of [["devil's ivy", 'Golden pothos'], ['Sansevieria trif', 'Snake plant'], ['ficus lyrata', 'Fiddle-leaf fig']]) {
    await search(page).fill(query);
    await expect(row(page, found)).toBeVisible();
  }
  await page.getByRole('button', { name: 'Clear the search' }).click();
  await expect(search(page)).toHaveValue('');
  await expect(search(page)).toBeFocused();
});

test('a plant without a guide gets the care of its genus, and says so', async ({ page }) => {
  await search(page).fill('philodendron gloriosum');
  await expect(page.getByRole('status')).toHaveText('No care guides and 1 more name');
  await row(page, 'Philodendron gloriosum').click();
  await expect(page.getByText('Care based on its genus')).toBeVisible();
  await expect(page.getByText('Treat it as toxic to pets')).toBeVisible();
  await row(page, 'Heartleaf philodendron').click();
  await expect(heading(page)).toHaveText('Heartleaf philodendron');
  await back(page);
  await expect(heading(page)).toHaveText('Philodendron gloriosum');
  await expect(row(page, 'Heartleaf philodendron')).toBeFocused();
  await back(page);
  await expect(search(page)).toHaveValue('philodendron gloriosum');
});

test('lists names 40 at a time and keeps them after a look at one', async ({ page }) => {
  await search(page).fill('begonia');
  const names = page.locator('.slim .row');
  await expect(names).toHaveCount(40);
  await page.getByRole('button', { name: 'Show more names' }).click();
  await expect(names).toHaveCount(80);
  await names.nth(75).click();
  await back(page);
  await expect(names).toHaveCount(80);
  await expect(names.nth(75)).toBeInViewport();
});

test('helps with a typo', async ({ page }) => {
  await search(page).fill('monstra');
  await expect(page.getByText('No plant called “monstra”')).toBeVisible();
  await page.getByRole('button', { name: 'monstera', exact: true }).click();
  await expect(row(page, 'Monstera deliciosa')).toBeVisible();
  await search(page).fill('refrigerator');
  await expect(page.getByText('Try its scientific name')).toBeVisible();
});

test('filters add up, and say when nothing fits', async ({ page }) => {
  const count = async () => parseInt((await page.getByRole('status').textContent())!);
  const pets = page.getByRole('button', { name: 'Safe for pets' });
  await pets.click();
  await expect(pets).toHaveAttribute('aria-pressed', 'true');
  const safe = await count();
  await page.getByRole('button', { name: 'Low light' }).click();
  expect(await count()).toBeLessThan(safe);
  await page.locator('.row').first().click();
  await expect(page.getByText('Safe for cats and dogs')).toBeVisible();
  await expect(page.getByText(/low (to medium )?light/i).first()).toBeVisible();
  await back(page);
  await search(page).fill('monstera');
  await expect(page.getByText('No care guide fits')).toBeVisible();
  await pets.click();
  await expect(row(page, 'Monstera deliciosa')).toBeVisible();
});

test('a search survives a look at another tab, and tapping Library again goes back to the list', async ({ page }) => {
  await search(page).fill('aloe');
  await row(page, 'Aloe vera').first().click();
  await tab(page, 'Light').click();
  await tab(page, 'Library').click();
  await expect(heading(page)).toHaveText('Aloe vera');
  await tab(page, 'Library').click();
  await expect(search(page)).toHaveValue('aloe');
});

test('says where every fact comes from, and takes a report of a mistake', async ({ page }) => {
  await search(page).fill('spider plant');
  await row(page, 'Chlorophytum comosum').click();
  await expect(page.getByText('Maybe toxic to cats and dogs')).toBeVisible();
  await expect(page.getByText('Merck Veterinary Manual lists it as toxic')).toBeVisible();
  await page.getByText('Where this comes from').click();
  await expect(page.getByRole('link', { name: 'NC State Extension' })).toHaveAttribute('href', 'https://plants.ces.ncsu.edu/plants/chlorophytum-comosum/');
  await expect(page.getByRole('link', { name: /^Photo .+, CC/ })).toHaveAttribute('target', '_blank');
  await expect(page.getByRole('link', { name: 'Report a mistake' })).toHaveAttribute('href', /^mailto:.+subject=Flora%3A%20a%20mistake%20about%20Spider%20plant$/);
});

test('credits every photo and links to its licence', async ({ page }) => {
  await page.getByRole('button', { name: 'Photos and sources' }).click();
  await expect(page.locator('.links').nth(3).getByRole('link')).toHaveCount(150);
  await expect(page.getByRole('link', { name: 'CC BY-SA 4.0', exact: true })).toHaveAttribute('href', 'https://creativecommons.org/licenses/by-sa/4.0/');
  await page.getByText('Texts of the licences').click();
  for (const words of ['react-dom', 'lucide-react', '@capacitor/core', '@litertjs/core', 'SIL OPEN FONT LICENSE', 'Apache License', 'Permission is hereby granted'])
    await expect(page.locator('.legal')).toContainText(words);
  await expectFits(page, 'licences');
  await back(page);
  await expect(page.getByRole('button', { name: 'Photos and sources' })).toBeFocused();
});

test('every library screen fits, and its text is readable', async ({ page }) => {
  const failures: string[] = [];
  async function check(name: string) {
    failures.push(...(await page.evaluate(lowContrast, name)));
    await expectFits(page, name);
  }
  await page.getByRole('button', { name: 'Hard to kill' }).click();
  await check('Filtered list');
  await page.getByRole('button', { name: 'Hard to kill' }).click();
  await search(page).fill('monstra');
  await check('Typo');
  await search(page).fill('pteris');
  await check('Names');
  // The longest texts: a disputed plant, one nobody has judged, one with spines, and care borrowed from a relative.
  for (const [query, name] of [['spider plant', 'Chlorophytum comosum'], ['cast iron', 'Aspidistra elatior'], ['bunny ears', 'Opuntia microdasys'], ['alocasia cuprea', 'Alocasia cuprea']]) {
    await search(page).fill(query);
    await row(page, name).first().click();
    await page.getByText('Where this comes from').click();
    await check(name);
    await back(page);
  }
  await page.getByRole('button', { name: 'Photos and sources' }).click();
  await check('Credits');
  expect(failures).toEqual([]);
});
