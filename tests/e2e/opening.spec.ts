import { expect, test, type Page } from '@playwright/test';

/** What one frame shows. Sizes and what is left of something go from 0 to 1. */
interface Frame {
  plant: { seen: number; size: number; leaves: number[] };
  logo: number;
  page: number;
  /** Where the logo is, and how big. */
  place: string;
  /** Whether every font that is needed has arrived. */
  fonts: boolean;
}

/** Plays the opening to its end and writes down what every frame shows. */
async function film(page: Page): Promise<Frame[]> {
  await page.addInitScript(() => {
    const frames: unknown[] = [];
    Object.assign(window, { frames });
    const seen = (part: Element) => Number(getComputedStyle(part).opacity);
    const turned = (part: Element) => new DOMMatrix(getComputedStyle(part).transform);
    (function look() {
      const opening = document.getElementById('opening');
      const [logo, plant, name] = ['.logo', '.plant', '.logo > svg > path'].map((part) => opening?.querySelector(part));
      if (opening && logo && plant && name) {
        const { x, y, width, height } = name.getBoundingClientRect();
        frames.push({
          plant: {
            seen: seen(plant),
            size: Math.round(turned(plant).a * 100) / 100,
            leaves: [...plant.querySelectorAll('.leaf')].map((leaf) => Math.abs(Math.round((Math.atan2(turned(leaf).b, turned(leaf).a) * 180) / Math.PI))),
          },
          logo: seen(logo),
          page: seen(opening),
          place: [x, y, width, height].join(' '),
          fonts: document.fonts.status === 'loaded',
        });
      }
      if (opening || !frames.length) requestAnimationFrame(look);
    })();
  });
  await page.goto('/');
  await expect(page.locator('#opening')).toHaveCount(0);
  return page.evaluate(() => (window as unknown as { frames: Frame[] }).frames);
}
const between = (from: number, to: number) => (value: number) => value > from && value < to;
const WHOLE = { seen: 1, size: 1, leaves: [0, 0] };

test('a plant grows and opens its leaves, then the logo makes way for the app', async ({ page }) => {
  const frames = await film(page);
  expect(frames[0]).toMatchObject({ plant: { seen: 0 }, logo: 1, page: 1 });
  expect(frames.map(({ plant }) => plant.size).some(between(0.3, 1))).toBe(true);
  for (const leaf of [0, 1]) expect(frames.map(({ plant }) => plant.leaves[leaf]).some(between(1, 28))).toBe(true);
  expect(frames.find(({ logo }) => logo < 1)?.plant).toEqual(WHOLE); // the whole logo is there before it goes
  expect(frames.map(({ logo }) => logo).some(between(0, 1))).toBe(true); // both fade, and do not jump
  expect(frames.map((frame) => frame.page).some(between(0, 1))).toBe(true);
  expect(frames.filter((frame) => frame.page < 1).every(({ logo }) => logo === 0)).toBe(true); // the logo never lies over the app
  expect(new Set(frames.map(({ place }) => place)).size).toBe(1); // and never moves
  await page.getByRole('navigation').getByRole('button', { name: 'Library' }).click(); // nothing lies over the app any more
  await expect(page.locator('main h1')).toHaveText('Plant library');
});

test('with Reduce Motion the plant is simply there, and it still fades', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const frames = await film(page);
  expect(frames.map(({ plant }) => plant.size).filter(between(0.3, 1))).toEqual([]);
  expect(frames.at(-1)!.plant).toEqual(WHOLE);
  expect(frames.map((frame) => frame.page).some(between(0, 1))).toBe(true);
  await expect(page.locator('main h1')).toBeVisible();
});

test('the app waits for its fonts, so its text does not change its look later', async ({ page }) => {
  await page.route('**/*.woff2', async (route) => {
    await new Promise((done) => setTimeout(done, 1500));
    await route.continue();
  });
  const frames = await film(page);
  expect(frames.some(({ fonts }) => !fonts)).toBe(true); // they did come late
  expect(frames.filter((frame) => frame.page < 1).every(({ fonts }) => fonts)).toBe(true);
});

test('“Flora” looks the same from the first moment to the last, whatever has loaded', async ({ page }) => {
  await page.route(/\.(js|woff2)$/, (route) => route.abort()); // the app never starts, and no font ever arrives
  await page.goto('/');
  await expect(page.locator('#opening')).toHaveText(''); // text would change its look the moment its font arrives
  const clip = (await page.locator('#opening .logo > svg > path').boundingBox())!;
  const first = await page.screenshot({ clip });
  for (const moment of [0, 250, 2000]) {
    await page.evaluate((time) => {
      const opening = document.getElementById('opening')!;
      opening.classList.add('grow');
      opening.getBoundingClientRect(); // starts the movement
      for (const movement of document.getAnimations()) Object.assign(movement, { currentTime: time });
    }, moment);
    expect((await page.screenshot({ clip, animations: 'allow' })).equals(first), `after ${moment} ms`).toBe(true);
  }
});

test('its first moment is the iPhone’s launch picture: logo and name in the middle, no plant yet', async ({ page }) => {
  await page.route('**/*.js', (route) => route.abort()); // the app never starts, so the page stays as it is
  await page.goto('/');
  await page.screenshot({ path: test.info().outputPath('opening.png') }); // WebKit's, from GitHub, to lay on the launch picture
  // The bottom layer is the widest, and the only one without an outline in the colour of the page.
  const parts = ['.logo', '.logo > svg > g > path:first-child', '.logo > svg > path'];
  const [logo, stack, name] = await Promise.all(parts.map((part) => page.locator(`#opening ${part}`).boundingBox()));
  const { width, height } = page.viewportSize()!;
  expect(Math.abs((stack!.x + name!.x + name!.width) / 2 - width / 2)).toBeLessThan(1);
  expect(Math.abs(logo!.y + logo!.height / 2 - height / 2)).toBeLessThan(1);
  expect((name!.x + name!.width - stack!.x) / width).toBeLessThan(0.5);
  await expect(page.locator('#opening .plant')).toHaveCSS('opacity', '0');
});

test('on an iPhone Apple’s picture goes before the plant grows, and the app comes even without an answer', async ({ page }) => {
  await page.addInitScript(() => {
    const calls: string[] = [];
    const Capacitor = {
      PluginHeaders: [{ name: 'SplashScreen', methods: [{ name: 'hide', rtype: 'promise' }] }],
      nativePromise(plugin: string, method: string) {
        calls.push(`${plugin}.${method} at "${document.getElementById('opening')?.className}"`);
        return new Promise(() => {}); // an iPhone that never answers
      },
    };
    Object.assign(window, { calls, Capacitor });
    Object.defineProperty(window, 'webkit', { configurable: true, value: { messageHandlers: { bridge: { postMessage() {} } } } }); // how Capacitor knows an iPhone
  });
  await page.goto('/');
  await expect(page.locator('#opening')).toHaveCount(0);
  expect(await page.evaluate(() => (window as unknown as { calls: string[] }).calls)).toEqual(['SplashScreen.hide at ""']);
});
