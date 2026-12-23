import { expect, test, type Locator, type Page } from '@playwright/test';
import type { Garden, Plant } from '../../src/engine/plants.ts';
import { expectFits, lowContrast, open, tab, tapTwice } from './helpers.ts';
import { cameraPhoto, files, fill, openWith, photosOf, saved } from './phone.ts';

const button = (page: Page | Locator, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' });
const heading = (page: Page) => page.getByRole('heading', { level: 1 });
const sheet = (page: Page) => page.getByRole('dialog').first();
const row = (page: Page, name: string) => page.locator('main .row', { hasText: name });
const plus = (page: Page) => page.getByRole('navigation').getByRole('button', { name: 'Add a plant' });
const trySave = (page: Page) => button(sheet(page), 'Save').click();
async function save(page: Page) {
  await trySave(page);
  await expect(page.getByRole('dialog')).toHaveCount(0);
}
const choose = (page: Page, group: string, option: string) => sheet(page).getByRole('group', { name: group }).getByRole('button', { name: option, exact: true }).click();
const search = (page: Page) => sheet(page).getByRole('searchbox', { name: 'Search plants' });
/** Whether a picture really shows something. */
const drawn = (picture: Locator) => expect.poll(() => picture.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth)).toBeGreaterThan(0);

const plant = (name: string, more: Partial<Plant> = {}): Plant => ({ id: name.toLowerCase().replace(/\W/g, ''), name, status: 'home', photos: [], ...more });
const GARDEN: Garden = {
  spots: [
    { id: 'kitchen', name: 'Kitchen, south window', outdoors: false },
    { id: 'balcony', name: 'Balcony', outdoors: true },
    { id: 'hall', name: 'Hallway', outdoors: false },
  ],
  plants: [
    plant('Snake plant', { species: 'Dracaena trifasciata', guide: 'dracaena-trifasciata', spot: 'kitchen', potSize: 'medium', material: 'terracotta' }),
    plant('Olive', { species: 'Olea europaea', spot: 'balcony' }),
    plant('Bob', { notes: 'A gift from Anna.\nNobody knows what it is.' }),
    plant('Philodendron gloriosum', { species: 'Philodendron gloriosum', status: 'wishlist', seller: 'Plant fair', price: '€45' }),
    plant('Hoya kerrii', { species: 'Hoya kerrii', status: 'ordered' }),
    plant('Calathea', { species: 'Goeppertia orbifolia', status: 'past', end: { why: 'died', on: '2026-03-03' } }),
  ],
};
const openGarden = async (page: Page, garden = GARDEN) => {
  await page.clock.install({ time: new Date('2026-12-22T12:40:00') });
  await openWith(page, [saved(garden)]);
  await tab(page, 'Plants').click();
};

test('adds a plant in a few taps, and it is still there after closing the app', async ({ page }) => {
  await open(page);
  await plus(page).click();
  await expect(search(page)).toBeFocused();
  await search(page).fill('monstera');
  await sheet(page).locator('.row', { hasText: 'Monstera deliciosa' }).click();
  await expect(sheet(page).getByLabel('Name', { exact: true })).toHaveValue('Swiss cheese plant');
  await button(sheet(page), 'Living room').click();
  await choose(page, 'Pot size, across the top', '11 to 17 cm');
  await choose(page, 'Pot material', 'Terracotta');
  await sheet(page).locator('input[type=file]').setInputFiles(await cameraPhoto(page));
  await drawn(sheet(page).getByAltText('Photo of Swiss cheese plant'));
  await save(page);

  await expect(heading(page)).toHaveText('Swiss cheese plant');
  await expect(heading(page)).toBeFocused();
  await expect(page.getByText('Terracotta, 11 to 17 cm')).toBeVisible();

  await page.reload();
  await tab(page, 'Plants').click();
  await expect(page.getByRole('heading', { name: 'Living room' })).toBeVisible();
  await drawn(row(page, 'Swiss cheese plant').locator('img'));
  await row(page, 'Swiss cheese plant').click();
  await drawn(page.getByAltText('Photo of Swiss cheese plant'));
  await expect(page.getByText('When the top third of the soil is dry')).toBeVisible();
  await expect(page.getByText('14 May 2025')).toBeVisible();
  await button(page, 'Back').click();
  await expect(row(page, 'Swiss cheese plant')).toBeFocused();
});

test('tapping + before the plants are read is not lost', async ({ page }) => {
  await openGarden(page);
  await page.addInitScript(() => {
    // The files open only once we say so.
    const real = IDBFactory.prototype.open;
    IDBFactory.prototype.open = function (...how) {
      const later = {} as Record<string, unknown>;
      const go = () => {
        const request = real.apply(this, how);
        for (const on of ['onupgradeneeded', 'onsuccess', 'onerror'] as const) {
          request[on] = (event: Event) => {
            if (on !== 'onerror') later.result = request.result;
            (later[on] as (event: Event) => void)(event);
          };
        }
      };
      Object.assign(window, { go });
      return later as unknown as IDBOpenDBRequest;
    };
  });
  await page.reload();
  await plus(page).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.evaluate(() => (window as unknown as { go: () => void }).go());
  await expect(search(page)).toBeFocused();
});

test('a plant the library does not list is added by hand, and its genus is enough for care', async ({ page }) => {
  await openGarden(page);
  await plus(page).click();
  await search(page).fill('avocado');
  await expect(sheet(page).getByText('No plant called “avocado”')).toBeVisible();
  await button(sheet(page), 'Add it by hand').click();
  await expect(sheet(page).getByLabel('Name', { exact: true })).toHaveValue('Avocado');
  await save(page);
  await expect(page.getByText('No care tips yet')).toBeVisible();

  await button(page, 'Choose its kind').click();
  await sheet(page).getByLabel('Scientific name').fill('philodendron ‘Moonlight’');
  await save(page);
  await expect(page.getByText('Treat it as toxic to pets')).toBeVisible();
  await button(page, /Full care guide/).click();
  await expect(page.getByText('This plant has no guide of its own')).toBeVisible();
  await expect(button(page, 'Add to your plants')).toHaveCount(0);
  await button(page, 'Back').click();
  await expect(heading(page)).toHaveText('Avocado');
  await expect(button(page, /Full care guide/)).toBeFocused();
});

test('a plant goes from the library to the wishlist, then home, then to the past', async ({ page }) => {
  await open(page);
  await tab(page, 'Library').click();
  await page.getByRole('searchbox').fill('string of hearts');
  await page.locator('main .row').first().click();
  await button(page, 'Add to your plants').click();
  await choose(page, 'Do you have it?', 'Wishlist');
  await expect(sheet(page).getByText('Pot material')).toHaveCount(0);
  await save(page);
  await expect(page.getByText('On your wishlist')).toBeVisible();
  await button(page, 'I ordered it').click();
  await button(page, 'It has arrived').click();
  await button(sheet(page), 'Balcony').click();
  await save(page);
  await expect(page.getByText('Balcony, outdoors')).toBeVisible();
  await expect(page.getByText('22 December 2026')).toBeVisible(); // the day it arrived
  await button(page, 'I no longer have it').click();
  await choose(page, 'What happened?', 'Gave it away');
  await sheet(page).getByLabel('When?').fill('2026-12-20');
  await save(page);
  await expect(page.getByText('Given away on 20 December 2026')).toBeVisible();
  await button(page, 'Back').click();
  await button(page, 'Past 1').click();
  await expect(row(page, 'Given away on 20 December 2026')).toBeVisible();
});

test('everything about a plant can be changed, also its kind', async ({ page }) => {
  await openGarden(page);
  await row(page, 'Snake plant').click();
  await button(page, 'Edit').click();
  await button(sheet(page), 'Change').click();
  await search(page).fill('zz plant');
  await sheet(page).locator('.row').first().click();
  await expect(sheet(page).getByLabel('Name', { exact: true })).toHaveValue('ZZ plant'); // it was only called after its kind
  await sheet(page).getByLabel('Name', { exact: true }).fill('Zoe');
  await button(sheet(page), 'Change').click();
  await search(page).fill('snake plant');
  await sheet(page).locator('.row').first().click();
  await expect(sheet(page).getByLabel('Name', { exact: true })).toHaveValue('Zoe'); // your own name stays
  await choose(page, 'Spot', 'Hallway');
  await choose(page, 'Pot material', 'Terracotta'); // tapped again, so no longer chosen
  await sheet(page).getByLabel('Notes').fill('Turned on Sundays');
  await sheet(page).locator('summary').click();
  for (const [label, value] of [['Cultivar', "'Laurentii'"], ['Got it on', '2026-03-14'], ['Seller', 'Plant fair'], ['Price', '€12'], ['Cuttings taken', '2']]) {
    await sheet(page).getByLabel(label).fill(value);
  }
  await save(page);
  await page.reload();
  await tab(page, 'Plants').click();
  await row(page, 'Zoe').click();
  for (const words of ['‘Laurentii’', 'Hallway', '11 to 17 cm pot', 'Turned on Sundays', '14 March 2026', 'Plant fair', '€12']) await expect(page.getByText(words)).toBeVisible();
  await button(page, 'Edit').click();
  await expect(sheet(page).getByLabel('Cuttings taken')).toHaveValue('2');
});

test('leaving with changes asks first, and a name is needed', async ({ page }) => {
  await openGarden(page);
  await row(page, 'Bob').click();
  await button(page, 'Edit').click();
  await button(sheet(page), 'Cancel').click();
  await expect(page.getByRole('dialog')).toHaveCount(0); // nothing changed, nothing asked
  await expect(button(page, 'Edit')).toBeFocused();

  await button(page, 'Edit').click();
  const name = sheet(page).getByLabel('Name', { exact: true });
  await name.fill('  ');
  await name.press('Enter'); // the keyboard goes away, and nothing is saved halfway
  await expect(name).not.toBeFocused();
  // More than once: left to itself, an iPhone's browser engine got this wrong only now and then.
  for (let time = 0; time < 5; time++) {
    await sheet(page).evaluate((all) => all.scrollTo(0, all.scrollHeight));
    await trySave(page);
    await expect(sheet(page).getByRole('alert')).toContainText('Give it a name first');
    await expect(name).toBeFocused();
    const below = await name.evaluate((field) => field.getBoundingClientRect().top - field.closest('dialog')!.querySelector('.bar')!.getBoundingClientRect().bottom);
    expect(below, 'the name and its label are in sight below the bar').toBeGreaterThan(24);
  }
  await name.fill('Robert');
  await page.keyboard.press('Escape');
  const ask = page.getByRole('dialog', { name: 'Leave without saving?' });
  await expect(button(ask, 'Keep editing')).toBeFocused();
  await button(ask, 'Keep editing').click();
  await expect(name).toHaveValue('Robert');
  await button(sheet(page), 'Cancel').click();
  await button(ask, 'Leave').click();
  await expect(heading(page)).toHaveText('Bob');
});

test('its older name on the label is enough to find its guide', async ({ page }) => {
  await openGarden(page);
  await row(page, 'Bob').click();
  await button(page, 'Edit').click();
  await sheet(page).getByLabel('Scientific name').fill('Sansevieria trifasciata');
  await save(page);
  await expect(page.getByText('Sansevieria trifasciata')).toBeVisible(); // as you typed it
  await expect(page.getByText('When the soil has dried out completely')).toBeVisible();
  await drawn(page.getByAltText('Photo of Bob')); // the guide's
  await button(page, /Full care guide/).click();
  await expect(heading(page)).toHaveText('Snake plant');
});

test('a photo is never lost, however quickly you save', async ({ page }) => {
  await openGarden(page);
  // The phone needs a while to open a photo: here, until we say so.
  await page.evaluate(() => {
    const real = Blob.prototype.arrayBuffer;
    Blob.prototype.arrayBuffer = function () {
      return new Promise((done) => Object.assign(window, { go: () => done(real.call(this)) }));
    };
  });
  const go = () => page.evaluate(() => (window as unknown as { go: () => void }).go());

  await plus(page).click();
  await button(sheet(page), 'Not listed? Add it by hand').click();
  await sheet(page).getByLabel('Name', { exact: true }).fill('Fern');
  await sheet(page).locator('input[type=file]').setInputFiles(await cameraPhoto(page));
  await expect(button(sheet(page), 'Save')).toBeDisabled();
  await go();
  await drawn(sheet(page).getByAltText('Photo of Fern'));
  await save(page);
  const strip = page.locator('.strip .shot img');
  await expect(strip).toHaveCount(1);

  await page.locator('main input[type=file]').setInputFiles(await cameraPhoto(page));
  await button(page, 'Edit').click();
  await sheet(page).getByLabel('Notes').fill('Likes the bathroom');
  await go();
  await expect(strip).toHaveCount(2); // arrives behind the open form
  await save(page);
  await expect(page.getByText('Likes the bathroom')).toBeVisible();
  await expect(strip).toHaveCount(2);
});

test('photos are turned upright, dated by the camera, and can be deleted', async ({ page }) => {
  await openGarden(page);
  await row(page, 'Bob').click();
  const add = page.locator('main input[type=file]');
  await add.setInputFiles([await cameraPhoto(page), await cameraPhoto(page, '2026:08:01 10:00:00')]);
  const strip = page.locator('.strip .shot img');
  await expect(strip).toHaveCount(2);
  await expect(page.locator('.strip .meta')).toHaveText(['1 Aug 2026', '14 May 2025']);
  const hero = page.getByAltText('Photo of Bob');
  await drawn(hero);
  const [width, height, top] = await hero.evaluate(async (image: HTMLImageElement) => {
    await image.decode(); // the app lets the browser do that later, and WebKit would copy an empty picture
    const canvas = document.createElement('canvas');
    const pen = canvas.getContext('2d')!;
    pen.drawImage(image, 0, 0);
    return [image.naturalWidth, image.naturalHeight, [...pen.getImageData(100, 100, 1, 1).data]] as const;
  });
  expect([width, height]).toEqual([800, 1600]); // upright, and no larger than it needs to be
  expect(top[0]).toBeGreaterThan(200); // red
  expect(top[2]).toBeLessThan(60);
  expect(await photosOf(page)).toHaveLength(4);
  expect(JSON.stringify(await files(page))).not.toContain(Buffer.from('2025:05:14').toString('base64').slice(0, 12)); // the camera's notes are gone

  await strip.nth(1).click();
  await expect(sheet(page).getByLabel('Taken on')).toHaveValue('2025-05-14');
  await sheet(page).getByLabel('Taken on').fill('2027-01-31');
  await expect(sheet(page).getByLabel('Taken on')).toHaveValue('2026-12-22'); // not after today
  await sheet(page).getByLabel('Taken on').fill('2024-01-31');
  await button(sheet(page), 'Use as the main photo').click();
  await expect(sheet(page).getByText('This is the main photo.')).toBeVisible();
  await button(sheet(page), 'Done').click();
  await expect(page.locator('.strip .meta')).toHaveText(['1 Aug 2026', '31 Jan 2024']);
  await strip.nth(1).click();
  await button(sheet(page), 'Delete this photo').click();
  await button(page.getByRole('dialog', { name: 'Delete this photo?' }), 'Delete').click();
  await expect(strip).toHaveCount(1);
  await expect.poll(() => photosOf(page)).toHaveLength(2);
  await page.reload();
  await tab(page, 'Plants').click();
  await row(page, 'Bob').click();
  await drawn(hero);
  await expect(strip).toHaveCount(1);
});

test('a file that is no photo is refused, and leaving the photo picker keeps the sheet open', async ({ page }) => {
  await openGarden(page);
  const broken = { name: 'IMG_2.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('not a photo') };
  await plus(page).click();
  await button(sheet(page), 'Not listed? Add it by hand').click();
  const input = sheet(page).locator('input[type=file]');
  await input.setInputFiles(broken);
  await expect(sheet(page).getByRole('alert')).toContainText('Flora cannot open this photo');
  await input.evaluate((field) => field.dispatchEvent(new Event('cancel', { bubbles: true })));
  await expect(sheet(page)).toBeVisible();
  await button(sheet(page), 'Cancel').click();

  await row(page, 'Bob').click();
  await page.locator('main input[type=file]').setInputFiles([broken, await cameraPhoto(page)]);
  await expect(page.locator('.strip .shot img')).toHaveCount(1); // the good one is kept
  await expect(page.getByRole('alert')).toContainText('Flora cannot open this photo');
});

test('a spot can be renamed, put outdoors and deleted, and its plants stay', async ({ page }) => {
  await openGarden(page);
  await expect(page.locator('main h2')).toHaveText(['Balcony, outdoors', 'Hallway', 'Kitchen, south window', 'No spot yet']);
  await button(page, 'Edit the spot Kitchen, south window').click();
  await expect(sheet(page).getByRole('heading', { name: 'Edit spot' })).toBeFocused(); // else WebKit draws a ring around Cancel
  const name = sheet(page).getByLabel('Name of the spot');
  await name.fill('balcony');
  await trySave(page);
  await expect(sheet(page).getByRole('alert')).toContainText('You already have a spot called balcony');
  await name.fill('Terrace');
  await choose(page, 'Indoors or outdoors?', 'Outdoors');
  await save(page);
  await expect(page.getByRole('heading', { name: 'Terrace, outdoors' })).toBeVisible();

  await button(page, 'Edit the spot Terrace').click();
  await button(sheet(page), 'Delete this spot').click();
  await expect(page.getByText('Its plant stays, without a spot.')).toBeVisible();
  await button(page.getByRole('dialog', { name: 'Delete Terrace?' }), 'Delete').click();
  await expect(page.locator('main h2')).toHaveText(['Balcony, outdoors', 'Hallway', 'No spot yet']);
  await expect(row(page, 'Snake plant')).toBeVisible();
  await button(page, 'Edit the spot Hallway').click(); // nobody lives there, so nothing to ask
  await button(sheet(page), 'Delete this spot').click();
  await expect(page.locator('main h2')).toHaveText(['Balcony, outdoors', 'No spot yet']);
});

test('typing a spot you already have does not make a second one', async ({ page }) => {
  await openGarden(page);
  await row(page, 'Bob').click();
  await button(page, 'Edit').click();
  await choose(page, 'Spot', 'New spot');
  await sheet(page).getByLabel('Name of the spot').fill('hallway ');
  await save(page);
  await expect(page.locator('main .chip')).toHaveText('Hallway');
  await button(page, 'Back').click();
  await expect(page.locator('main h2')).toHaveText(['Balcony, outdoors', 'Hallway', 'Kitchen, south window']);
});

test('a double tap cannot answer the question before a plant is deleted', async ({ page }) => {
  await openGarden(page);
  await row(page, 'Bob').click();
  await button(page, 'Edit').click();
  const ask = page.getByRole('dialog', { name: 'Delete Bob?' });
  await tapTwice(page, button(sheet(page), 'Delete this plant'));
  await page.waitForTimeout(300);
  await expect(ask).toBeVisible();
  await tapTwice(page, button(ask, 'Keep it'));
  await page.waitForTimeout(300);
  await expect(ask).toHaveCount(0);
  await expect(sheet(page).getByLabel('Name', { exact: true })).toHaveValue('Bob');
});

test('deleting a plant asks first and takes its photos with it', async ({ page }) => {
  await openGarden(page);
  await row(page, 'Bob').click();
  await page.locator('main input[type=file]').setInputFiles(await cameraPhoto(page));
  await expect(page.locator('.strip .shot img')).toHaveCount(1);
  await button(page, 'Edit').click();
  await button(sheet(page), 'Delete this plant').click();
  await button(page.getByRole('dialog', { name: 'Delete Bob?' }), 'Keep it').click();
  await expect(sheet(page).getByLabel('Name', { exact: true })).toHaveValue('Bob');
  await button(sheet(page), 'Delete this plant').click();
  await button(page.getByRole('dialog', { name: 'Delete Bob?' }), 'Delete').click();
  await expect(heading(page)).toHaveText('Your plants');
  await expect(row(page, 'Bob')).toHaveCount(0);
  await expect.poll(() => photosOf(page)).toEqual([]);
  await page.reload();
  await tab(page, 'Plants').click();
  await expect(row(page, 'Olive')).toBeVisible();
  await expect(row(page, 'Bob')).toHaveCount(0);
});

test('on a full phone it says so, keeps what you typed, and saves once there is space', async ({ page }) => {
  await openGarden(page);
  await row(page, 'Bob').click();
  await button(page, 'Edit').click();
  await sheet(page).getByLabel('Name', { exact: true }).fill('Robert');
  await fill(page, true);
  await trySave(page);
  await expect(sheet(page).getByRole('alert')).toContainText('Flora could not save this');
  await expect(sheet(page).getByLabel('Name', { exact: true })).toHaveValue('Robert');
  await expect(heading(page)).toHaveText('Bob'); // the page behind it shows what is really saved
  await fill(page, false);
  await save(page);
  await expect(heading(page)).toHaveText('Robert');
  await fill(page, true);
  await page.locator('main input[type=file]').setInputFiles(await cameraPhoto(page));
  await expect(page.getByRole('alert')).toContainText('Flora could not save this');
  await expect(page.locator('.strip .shot img')).toHaveCount(0);
});

test('a new plant that cannot be saved leaves no photo behind, and keeps it for the next try', async ({ page }) => {
  await openGarden(page);
  await plus(page).click();
  await search(page).fill('monstera');
  await sheet(page).locator('.row', { hasText: 'Monstera deliciosa' }).click();
  await sheet(page).locator('input[type=file]').setInputFiles(await cameraPhoto(page));
  await drawn(sheet(page).getByAltText('Photo of Swiss cheese plant'));
  await fill(page, true, '/LIBRARY/garden/');
  await trySave(page);
  await expect(sheet(page).getByRole('alert')).toContainText('Flora could not save this');
  expect(await photosOf(page)).toEqual([]);
  await fill(page, false);
  await save(page);
  expect(await photosOf(page)).toHaveLength(2);
  await drawn(page.getByAltText('Photo of Swiss cheese plant'));
});

test('when the last save was cut off, the one before it opens', async ({ page }) => {
  const newer = saved({ ...GARDEN, plants: [plant('Half a plant')] }, 3);
  await openWith(page, [saved(GARDEN), newer.slice(0, -20)]);
  await tab(page, 'Plants').click();
  await expect(row(page, 'Snake plant')).toBeVisible();
  await expect(row(page, 'Half a plant')).toHaveCount(0);
});

for (const [name, texts, title] of [
  ['damaged', ['{"format":1,"numb', ''], 'Flora cannot open your plants'],
  ['made by a newer Flora', [saved(GARDEN, 2, 2)], 'Your plants need a newer Flora'],
] as const) {
  test(`files that are ${name} are never saved over`, async ({ page }) => {
    await openWith(page, [...texts]);
    await expect(heading(page)).toBeVisible();
    await plus(page).click(); // shows what is wrong, instead of a form that cannot be saved
    await expect(page.getByRole('alert')).toContainText(title);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await button(page, 'Try again').click();
    await expect(page.getByRole('alert')).toContainText(title);
    expect(Object.values(await files(page))).toEqual(texts);
    await tab(page, 'Library').click();
    await expect(page.getByText('150 full care guides')).toBeVisible(); // the rest still works
  });
}

test('every new screen fits, can be tapped and can be read', async ({ page }) => {
  await openGarden(page);
  const unreadable: string[] = [];
  async function look(name: string) {
    await expectFits(page, name);
    unreadable.push(...(await page.evaluate(lowContrast, name)));
  }
  for (const list of ['Wishlist 1', 'Ordered 1', 'Past 1', 'At home 3']) {
    await button(page, list).click();
    await look(list);
  }
  for (const name of ['Snake plant', 'Bob']) {
    await row(page, name).click();
    await look(name);
    await button(page, 'Edit').click();
    await look(`${name} edit`);
    await button(sheet(page), 'Delete this plant').click();
    await look(`${name} delete`);
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await button(page, 'Back').click();
  }
  await button(page, 'Edit the spot Balcony').click();
  await look('Spot');
  await page.keyboard.press('Escape');
  await plus(page).click();
  await look('Add');
  expect(unreadable).toEqual([]);
});
