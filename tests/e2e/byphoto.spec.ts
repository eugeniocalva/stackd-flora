// "What plant is this?", in Add a plant and in the library. The photos are the ones of the care guides.
import { expect, test, type Locator, type Page } from '@playwright/test';
import { openHome } from './garden.ts';
import { expectFits, lowContrast, open, tab } from './helpers.ts';
import { photosOf } from './phone.ts';

const button = (page: Page | Locator, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' });
const sheet = (page: Page) => page.getByRole('dialog').first();
const plus = (page: Page) => page.getByRole('navigation').getByRole('button', { name: 'Add a plant' });
const heading = (page: Page) => page.getByRole('heading', { level: 1 });
const file = (plant: string) => `public/plants/${plant}.webp`;
const recognise = (part: Page | Locator, plant: string) => part.getByLabel('Recognise by photo').setInputFiles(file(plant));
const matches = (part: Page | Locator) => part.locator('.matches button');
const status = (part: Page | Locator) => part.getByRole('status');

/** The model is certain of our Pilea photo, so another name for it gives us any plant we like. */
const callPilea = (page: Page, name: string) =>
  page.route('**/recognise/names.json', async (route) => {
    const answer = await route.fetch();
    await route.fulfill({ body: (await answer.text()).replace('"Pilea peperomioides"', JSON.stringify(name)), contentType: 'application/json' });
  });

test('adds a plant by its photo, which becomes its first one and goes nowhere else', async ({ page }) => {
  const outside: string[] = [];
  page.on('request', (request) => new URL(request.url()).origin === 'http://localhost:5191' || /^(data|blob):/.test(request.url()) || outside.push(request.url()));
  await open(page);
  await plus(page).click();
  await recognise(sheet(page), 'pilea-peperomioides');
  await expect(sheet(page).getByRole('heading', { name: 'What plant is this?' })).toBeFocused();
  await expect(sheet(page).getByAltText('Your photo')).toBeVisible();
  await expect(status(sheet(page))).toHaveText('Most likely');
  await expect(sheet(page)).toContainText('Compare the pictures before you choose');
  await matches(sheet(page)).first().click();

  await expect(sheet(page).getByLabel('Name', { exact: true })).toHaveValue('Chinese money plant');
  await expect(sheet(page).getByAltText('Photo of Chinese money plant')).toBeVisible();
  expect(await photosOf(page)).toEqual([]);
  await button(sheet(page), 'Save').click();
  await expect(heading(page)).toHaveText('Chinese money plant');
  await expect(page.locator('.strip .shot img')).toHaveCount(1);
  expect(await photosOf(page)).toHaveLength(2); // large and small
  expect(outside).toEqual([]);
});

test('up to three photos count together, and when none fits the photo is kept for the search', async ({ page }) => {
  await open(page);
  await plus(page).click();
  const another = sheet(page).getByLabel('Add another photo');
  await recognise(sheet(page), 'pilea-peperomioides');
  await expect(matches(sheet(page)).first()).toContainText('Chinese money plant');
  await another.setInputFiles(file('ficus-lyrata'));
  await expect(sheet(page).getByAltText('Your photo 2 of 2')).toBeVisible();
  await expect(status(sheet(page))).toHaveText('Not sure. Perhaps one of these'); // two plants, half and half
  await expect(sheet(page).locator('.matches')).toContainText('Chinese money plant');
  await expect(sheet(page).locator('.matches')).toContainText('Fiddle-leaf fig');
  await another.setInputFiles(file('pilea-peperomioides'));
  await expect(sheet(page).getByAltText('Your photo 3 of 3')).toBeVisible();
  await expect(matches(sheet(page)).first()).toContainText('Chinese money plant');
  await expect(another).toHaveCount(0);

  await button(sheet(page), 'None of these').click();
  const search = sheet(page).getByRole('searchbox', { name: 'Search plants' });
  await expect(search).toBeFocused();
  await expect(sheet(page)).toContainText('Your photo goes with the plant you choose here.');
  await button(sheet(page), 'Cancel').click(); // the photo may be nowhere else
  await button(page, 'Keep editing').click();
  await search.fill('golden pothos');
  await sheet(page).locator('.row', { hasText: 'Epipremnum aureum' }).click();
  await expect(sheet(page).getByRole('img', { name: /^Photo of/ })).toBeVisible();
});

test('the photo of the plant you choose is the one that is kept', async ({ page }) => {
  await open(page);
  await plus(page).click();
  await recognise(sheet(page), 'ficus-lyrata');
  await button(sheet(page), 'None of these').click();
  const first = await sheet(page).locator('.kept img').getAttribute('src');
  await recognise(sheet(page), 'pilea-peperomioides'); // another plant after all
  const second = await sheet(page).locator('.seen img').getAttribute('src'); // the kept one has gone by then
  expect(second).not.toBe(first);
  await matches(sheet(page)).first().click();
  await expect(sheet(page).getByRole('img', { name: /^Photo of/ })).toHaveAttribute('src', second!);
  // One more look, to change the kind: now the photo in the form stays.
  await button(sheet(page), 'Change').click();
  await recognise(sheet(page), 'aloe-vera');
  await matches(sheet(page)).first().click();
  await expect(sheet(page).getByRole('img', { name: /^Photo of/ })).toHaveAttribute('src', second!);
});

test('Back from the suggestions forgets the photo', async ({ page }) => {
  await open(page);
  await plus(page).click();
  await recognise(sheet(page), 'pilea-peperomioides');
  await expect(matches(sheet(page)).first()).toBeVisible();
  await button(sheet(page), 'Back').click();
  await expect(sheet(page).getByRole('searchbox')).toBeFocused();
  await expect(sheet(page).locator('.kept')).toHaveCount(0);
  await button(sheet(page), 'Cancel').click();
  await expect(page.locator('dialog')).toHaveCount(0);
});

test('the library says what a plant is without adding it, and adds it with the photo if you like', async ({ page }) => {
  await open(page);
  await tab(page, 'Library').click();
  await recognise(page, 'phalaenopsis'); // one that Flora taught the model
  await expect(heading(page)).toHaveText('What plant is this?');
  await expect(heading(page)).toBeFocused();
  const orchid = matches(page).filter({ hasText: 'Moth orchid' });
  await orchid.click();
  await expect(heading(page)).toHaveText('Moth orchid');
  await expect(page.getByText('Safe for cats and dogs')).toBeVisible();
  await button(page, 'Back').click();
  await expect(orchid).toBeFocused();
  await button(page, 'Back').click();
  await expect(page.getByLabel('Recognise by photo')).toBeFocused();
  expect(await photosOf(page)).toEqual([]);

  await recognise(page, 'phalaenopsis');
  await orchid.click();
  await button(page, 'Add to your plants').click();
  await expect(sheet(page).getByAltText('Photo of Moth orchid')).toBeVisible();
  await button(sheet(page), 'Wishlist').click();
  await button(sheet(page), 'Save').click();
  await expect(page.locator('dialog')).toHaveCount(0);
  expect(await photosOf(page)).toHaveLength(2);

  // Found by name instead, a plant gets no photo.
  await tab(page, 'Library').click();
  await tab(page, 'Library').click();
  await page.locator('main .row', { hasText: 'Aloe vera' }).click();
  await button(page, 'Add to your plants').click();
  await expect(sheet(page).getByLabel('Add a photo')).toBeVisible();
});

test('adding the same plant from the library twice gives each its own photo', async ({ page }) => {
  await open(page);
  await tab(page, 'Library').click();
  await recognise(page, 'pilea-peperomioides');
  await matches(page).first().click();
  for (const files of [2, 4]) {
    await button(page, 'Add to your plants').click();
    await button(sheet(page), 'Save').click();
    await expect(page.locator('dialog')).toHaveCount(0);
    expect(await photosOf(page)).toHaveLength(files);
    await tab(page, 'Library').click();
  }
});

test('a plant without any care says so before you add it', async ({ page }) => {
  await callPilea(page, 'Quercus robur');
  await open(page);
  await tab(page, 'Library').click();
  await recognise(page, 'pilea-peperomioides');
  const oak = matches(page).filter({ hasText: 'Quercus robur' });
  await expect(oak).toContainText('Flora has no care for this plant');
  await oak.click();
  await expect(page.getByText('not how to care for it or whether it is safe for pets')).toBeVisible();
  await expectFits(page, 'no-care');
  await button(page, 'Add to your plants').click();
  await button(sheet(page), 'Save').click();
  await expect(page.locator('main')).toContainText('Quercus robur');
});

test('when the model does not start, you can try again or search by name', async ({ page }) => {
  await page.route('**/recognise/plants.tflite', (route) => route.abort());
  await open(page);
  await plus(page).click();
  await recognise(sheet(page), 'pilea-peperomioides');
  await expect(sheet(page).getByRole('alert')).toContainText('Flora could not look at this photo');
  await button(sheet(page), 'Try again').click();
  await expect(sheet(page).getByRole('alert')).toContainText('Flora could not look at this photo');
  await page.unroute('**/recognise/plants.tflite');
  await button(sheet(page), 'Try again').click();
  await expect(matches(sheet(page)).first()).toContainText('Chinese money plant');
});

test('an iPhone that cannot run the model says so and offers the search', async ({ page }) => {
  await page.addInitScript(() => Reflect.deleteProperty(window, 'WebAssembly')); // as Lockdown Mode does
  await open(page);
  await plus(page).click();
  await recognise(sheet(page), 'pilea-peperomioides');
  await expect(sheet(page).getByRole('alert')).toContainText('Flora cannot recognise plants on this iPhone');
  await expect(button(sheet(page), 'Try again')).toHaveCount(0);
  await expectFits(page, 'by-photo-unable');
  await button(sheet(page), 'Search by name').click();
  await expect(sheet(page).getByRole('searchbox')).toBeFocused();
  await expect(sheet(page).locator('.kept')).toBeVisible();
});

test('a file that is no photo is refused, and going back at once does no harm', async ({ page }) => {
  await open(page);
  await tab(page, 'Library').click();
  await page.getByLabel('Recognise by photo').setInputFiles({ name: 'IMG_2.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('not a photo') });
  await expect(page.getByRole('alert')).toContainText('Flora cannot open this photo');
  // Three times in and out, while the model is still being loaded.
  for (const plant of ['ficus-lyrata', 'aloe-vera', 'pilea-peperomioides']) {
    await recognise(page, plant);
    await expect(heading(page)).toHaveText('What plant is this?');
    await button(page, 'Back').click();
  }
  await expect(heading(page)).toHaveText('Plant library');
  await recognise(page, 'pilea-peperomioides');
  await expect(matches(page).first()).toContainText('Chinese money plant');
});

test('changing the kind of a plant you have offers no photo', async ({ page }) => {
  await openHome(page);
  await tab(page, 'Plants').click();
  await page.locator('main .row', { hasText: 'Bob' }).click();
  await button(page, 'Edit').click();
  await button(sheet(page), 'Find it in the library').click();
  await expect(sheet(page).getByRole('searchbox')).toBeVisible();
  await expect(sheet(page).getByLabel('Recognise by photo')).toHaveCount(0);
});

test('the suggestions fit and can be read, with large text too', async ({ page }) => {
  const unreadable: string[] = [];
  const see = async (name: string) => {
    await expectFits(page, name);
    unreadable.push(...(await page.evaluate(lowContrast, name)));
  };
  await callPilea(page, 'Heptapleurum actinophyllum'); // no guide, so a drawing and one line more
  await open(page);
  for (const size of ['', '-large']) {
    if (size) await page.evaluate(() => (document.documentElement.style.fontSize = '160%'));
    await tab(page, 'Library').click();
    await expect(page.locator('dialog')).toHaveCount(0); // the one from the size before slides away
    await see(`by-photo-library${size}`);
    await recognise(page, 'pilea-peperomioides');
    await expect(matches(page).first()).toContainText('Care based on its genus');
    await see(`by-photo-found${size}`);
    await button(page, 'Back').click();
    await plus(page).click();
    await recognise(sheet(page), 'pilea-peperomioides');
    for (const [i, plant] of ['ficus-lyrata', 'aloe-vera'].entries()) {
      await sheet(page).getByLabel('Add another photo').setInputFiles(file(plant));
      await expect(sheet(page).getByAltText(`Your photo ${i + 2} of ${i + 2}`)).toBeVisible();
    }
    await expect(matches(sheet(page))).toHaveCount(3);
    await see(`by-photo-sheet${size}`);
    await button(sheet(page), 'None of these').click();
    await see(`by-photo-kept${size}`);
    await button(sheet(page), 'Cancel').click();
    await button(page, 'Leave').click();
  }
  expect(unreadable).toEqual([]);
});
