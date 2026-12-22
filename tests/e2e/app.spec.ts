import { expect, test, type Page } from '@playwright/test';

/** What the lux meter and the phone said, enough to fill the log without 30 measurements. */
const sample = (i: number, wrong = false) => ({
  at: new Date(Date.UTC(2026, 11, 22, 9, i)).toISOString(),
  spot: ['Kitchen', 'Bedroom', 'Hallway'][i % 3],
  lux: 1_000,
  meter: wrong ? 60 : 1_300,
  spread: 0.02,
  steady: true,
  model: 'Simulator',
  aperture: 1.9,
  exposure: 0.0141,
  iso: 64,
  offset: 0,
});

async function open(page: Page, readings: object[] = []) {
  await page.clock.install({ time: new Date('2026-12-22T12:40:00') });
  await page.addInitScript((log) => {
    if (log !== '[]' && !localStorage.length) localStorage.setItem('CapacitorStorage.light-log', log);
  }, JSON.stringify(readings));
  await page.goto('/');
}
const tab = (page: Page, name: string) => page.getByRole('navigation').getByRole('button', { name, exact: true });

async function measure(page: Page, spot: string) {
  await page.getByLabel('Which spot?').fill(spot);
  await page.getByRole('button', { name: 'Measure light' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.clock.runFor(10_000);
}

test('the four tabs open and say which one is open', async ({ page }) => {
  await open(page);
  await expect(page.getByText('Tuesday 22 December')).toBeVisible();
  for (const [name, title] of [['Plants', 'Your plants'], ['Light', 'Light meter'], ['Library', 'Plant library'], ['Today', 'One thing to test']]) {
    await tab(page, name).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
    await expect(tab(page, name)).toHaveAttribute('aria-current', 'page');
    await expect(page.locator('[aria-current]')).toHaveCount(1);
  }
});

test('the + button explains itself and leads to the light meter', async ({ page }) => {
  await open(page);
  const plus = page.getByRole('button', { name: 'Add a plant' });
  await plus.click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(plus).toBeFocused();
  await plus.click();
  await page.getByRole('button', { name: 'Test the light meter' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Light meter');
});

test('measures, compares with the lux meter, and still has the reading after a restart', async ({ page }) => {
  await open(page);
  await tab(page, 'Light').click();
  await page.getByLabel('Pretend place').selectOption('East window sill');
  await measure(page, 'Kitchen');
  await expect(page.getByText('Bright light')).toBeVisible();
  await expect(page.getByText('Not adjusted to your lux meter yet')).toBeVisible();

  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('alert')).toContainText('Type the number on the lux meter');
  await page.getByLabel('What does the lux meter show?').fill('7,800');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('1 of 30 readings')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Measure light' })).toBeFocused();

  await page.reload();
  await expect(page.getByText('1 of 30 readings, 1 of 3 spots')).toBeVisible();
  await tab(page, 'Light').click();
  await expect(page.getByText('Lux meter 7,800 lx')).toBeVisible();

  // The next reading is adjusted with the first one: 2,400 lux now reads as about 2,400.
  await page.getByLabel('Pretend place').selectOption('Living room, cloudy');
  await measure(page, 'Living room');
  await expect(page.getByText('adjusted with 1 lux meter reading.')).toBeVisible();
  await expect(page.getByText(/^2,[345]00 lx$/)).toBeVisible();
});

test('a spot needs a name, and earlier spots are one tap away', async ({ page }) => {
  await open(page, [sample(1), sample(2)]);
  await tab(page, 'Light').click();
  await page.getByRole('button', { name: 'Hallway' }).click();
  await expect(page.getByLabel('Which spot?')).toHaveValue('Hallway');
  await page.getByLabel('Which spot?').fill('  ');
  await page.getByRole('button', { name: 'Measure light' }).click();
  await expect(page.getByRole('alert')).toContainText('Give the spot a name first');
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('the screen is black while measuring, and cancelling saves nothing', async ({ page }) => {
  await open(page);
  await tab(page, 'Light').click();
  await page.getByLabel('Which spot?').fill('Kitchen');
  await page.getByRole('button', { name: 'Measure light' }).click();
  const dark = page.getByRole('dialog', { name: 'Measuring light' });
  await expect(dark).toHaveCSS('background-color', 'rgb(0, 0, 0)');
  expect(await dark.boundingBox()).toMatchObject({ x: 0, y: 0, ...page.viewportSize() });
  await dark.getByRole('button', { name: 'Cancel' }).click();
  await expect(dark).toHaveCount(0);
  await page.clock.runFor(10_000);
  await expect(page.getByLabel('What does the lux meter show?')).toHaveCount(0);
  await expect(page.getByRole('alert')).toHaveCount(0);
});

for (const [place, title] of [
  ['Camera not allowed', 'The camera is not allowed'],
  ['Camera does not start', 'The camera did not start'],
  ['Camera sends nothing', 'The camera sent nothing'],
]) {
  test(`says what to do: ${place}`, async ({ page }) => {
    await open(page);
    await tab(page, 'Light').click();
    await page.getByLabel('Pretend place').selectOption(place);
    await page.getByLabel('Which spot?').fill('Kitchen');
    await page.getByRole('button', { name: 'Measure light' }).click();
    await page.clock.runFor(10_000);
    await expect(page.getByRole('alert')).toContainText(title);
    await expect(page.getByRole('button', { name: 'Measure light' })).toBeVisible();
  });
}

test('gives a verdict after 30 readings, and deleting one takes it back', async ({ page }) => {
  await open(page, Array.from({ length: 30 }, (_, i) => sample(i, i < 3)));
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('The test is done');
  await tab(page, 'Light').click();
  await expect(page.getByText('The camera is accurate enough')).toBeVisible();
  await expect(page.getByText('27 of 30 good')).toBeVisible();
  await page.locator('details', { hasText: 'Lux meter 1,300 lx' }).first().locator('summary').click();
  await page.getByRole('button', { name: 'Delete this reading' }).click();
  await expect(page.getByText('29 of 30 readings')).toBeVisible();
  await expect(page.getByText('The camera is accurate enough')).toHaveCount(0);
});

test('says to fall back when 4 of 30 are far off', async ({ page }) => {
  await open(page, Array.from({ length: 30 }, (_, i) => sample(i, i < 4)));
  await tab(page, 'Light').click();
  await expect(page.getByText('The camera is not accurate enough')).toBeVisible();
});

test('shares every raw number, oldest first', async ({ page }) => {
  await page.addInitScript(() => {
    Object.assign(navigator, { share: async (data: ShareData) => Object.assign(window, { shared: data.text }) });
  });
  await open(page, [sample(2), sample(1)]);
  await tab(page, 'Light').click();
  await page.getByRole('button', { name: 'Share the log' }).click();
  const lines = await page.waitForFunction(() => (window as unknown as { shared?: string }).shared?.split('\n'));
  expect(await lines.jsonValue()).toEqual([
    'at,spot,meter,lux,spread,steady,model,aperture,exposure,iso,offset,brightness,luma',
    '"2026-12-22T09:01:00.000Z","Bedroom",1300,1000,0.02,true,"Simulator",1.9,0.0141,64,0,,',
    '"2026-12-22T09:02:00.000Z","Hallway",1300,1000,0.02,true,"Simulator",1.9,0.0141,64,0,,',
  ]);
});

test('nothing is too wide, too small to tap, or hidden behind the tab bar', async ({ page }) => {
  await open(page, Array.from({ length: 6 }, (_, i) => sample(i)));
  for (const name of ['Today', 'Plants', 'Library', 'Light']) {
    await tab(page, name).click();
    await expect(page.locator('main > *').first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${name} scrolls sideways`).toBe(0);
    // Chips look smaller than they are: their ::after adds 8 px above and below.
    const small = await page.locator('button:visible, summary:visible, input:visible, select:visible').evaluateAll((parts) =>
      parts
        .map((part) => ({ part, height: part.getBoundingClientRect().height + (part.matches('.chip') ? 16 : 0) }))
        .filter(({ height }) => height < 48)
        .map(({ part, height }) => `${part.textContent} ${height}`),
    );
    expect(small, `${name} has small targets`).toEqual([]);
    await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
    const gap = await page.evaluate(() => {
      const end = document.querySelector('main')!.lastElementChild!.getBoundingClientRect().bottom;
      return document.querySelector('.nav')!.getBoundingClientRect().top - end;
    });
    expect(gap, `${name} ends behind the tab bar`).toBeGreaterThanOrEqual(0);
  }
});

test('all text is readable on its background', async ({ page }) => {
  await open(page, Array.from({ length: 30 }, (_, i) => sample(i, i < 3)));
  const failures: string[] = [];
  for (const name of ['Today', 'Plants', 'Library', 'Light']) {
    await tab(page, name).click();
    await expect(page.locator('main > *').first()).toBeVisible();
    failures.push(...(await page.evaluate(lowContrast, name)));
  }
  expect(failures).toEqual([]);
});

/** Text under 4.5:1 on the nearest solid colour behind it. */
function lowContrast(where: string): string[] {
  const parse = (color: string) => (color.match(/[\d.]+/g) ?? []).map(Number);
  const light = ([r, g, b]: number[]) => {
    const [x, y, z] = [r, g, b].map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
    return 0.2126 * x + 0.7152 * y + 0.0722 * z;
  };
  const found: string[] = [];
  for (const part of document.querySelectorAll<HTMLElement>('body *')) {
    const words = [...part.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.textContent!.trim());
    if (!words || !part.offsetParent) continue;
    let behind: HTMLElement | null = part;
    while (behind && (parse(getComputedStyle(behind).backgroundColor)[3] ?? 1) < 0.8) behind = behind.parentElement;
    const a = light(parse(getComputedStyle(part).color));
    const b = light(parse(getComputedStyle(behind ?? document.body).backgroundColor));
    const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    if (ratio < 4.5) found.push(`${where}: "${part.textContent!.trim().slice(0, 40)}" ${ratio.toFixed(2)}`);
  }
  return found;
}
