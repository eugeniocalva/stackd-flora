import { expect, test, type Locator, type Page } from '@playwright/test';

export async function open(page: Page, readings: object[] = []) {
  await page.clock.install({ time: new Date('2026-12-22T12:40:00') });
  await page.addInitScript((log) => {
    if (log !== '[]' && !localStorage.length) localStorage.setItem('CapacitorStorage.light-log', log);
  }, JSON.stringify(readings));
  await page.goto('/');
}
export const tab = (page: Page, name: string) => page.getByRole('navigation').getByRole('button', { name, exact: true });

/** A double tap as a thumb does it: the second one comes in the same place when the screen has already changed. */
export async function tapTwice(page: Page, part: Locator) {
  await part.click({ trial: true }); // waits until nothing lies over it, such as the opening
  const { x, y, width, height } = (await part.boundingBox())!;
  await page.touchscreen.tap(x + width / 2, y + height / 2);
  await page.waitForTimeout(150);
  await page.touchscreen.tap(x + width / 2, y + height / 2);
}

/** Nothing on this screen, or in the sheet over it, may scroll sideways, be too small to tap, or end behind the tab bar. */
export async function expectFits(page: Page, name: string) {
  await expect(page.locator('main > *').first(), `${name} stays empty`).toBeAttached(); // on a busy computer a screen comes a moment later
  await expect(page.locator('.leaving'), `${name} still has a closed sheet over it`).toHaveCount(0);
  // This PC has no WebKit, so pictures from GitHub are the only way to see how it draws the app.
  if (test.info().project.name === 'webkit') {
    const size = page.viewportSize()!;
    const sheet = await page.evaluate(() => document.querySelector('dialog[open]')?.scrollHeight);
    // A sheet scrolls by itself, so the screen is longer for a moment to have all of it in the picture.
    if (sheet) await page.setViewportSize({ ...size, height: Math.min(2000, Math.max(size.height, sheet + 40)) });
    await page.screenshot({ path: test.info().outputPath(`${name}.png`), fullPage: !sheet, scale: 'css', animations: 'disabled' });
    if (sheet) await page.setViewportSize(size);
  }
  const sideways = await page.evaluate(() => [document.documentElement, ...document.querySelectorAll('dialog[open]')].map((part) => part.scrollWidth - part.clientWidth));
  expect(Math.max(...sideways), `${name} scrolls sideways`).toBe(0);
  const outside = await page.locator('.card .btn:visible').evaluateAll((parts) =>
    parts
      .map((part) => ({ part, card: part.closest('.card, dialog')! })) // a sheet lies over the card it was opened from
      .filter(({ part, card }) => card.matches('.card') && (part.getBoundingClientRect().right > card.getBoundingClientRect().right - 8 || part.scrollWidth > part.clientWidth + 1))
      .map(({ part }) => part.textContent),
  );
  expect(outside, `${name} has buttons that stick out`).toEqual([]);
  // Chips look smaller than they are: their ::after adds 8 px above and below.
  const small = await page.locator('button:visible, a:visible, summary:visible, input:visible, select:visible, textarea:visible').evaluateAll((parts) =>
    parts
      .map((part) => ({ part, height: part.getBoundingClientRect().height + (part.matches('.chip') ? 16 : 0) }))
      .filter(({ height }) => height < 47.9) // browsers round
      .map(({ part, height }) => `${part.textContent} ${height}`),
  );
  expect(small, `${name} has small targets`).toEqual([]);
  // VoiceOver reads these out by their name.
  const nameless = (await page.locator('body').ariaSnapshot()).split('\n').filter((line) => /^\s*- (button|link|textbox|searchbox|checkbox|radio|combobox|slider|img|dialog)(:| \[|$)/.test(line));
  expect(nameless, `${name} has parts without a name`).toEqual([]);
  if (sideways.length > 1) return; // a sheet covers the tab bar
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  const gap = await page.evaluate(() => {
    const end = document.querySelector('main')!.lastElementChild!.getBoundingClientRect().bottom;
    return document.querySelector('.nav')!.getBoundingClientRect().top - end;
  });
  expect(gap, `${name} ends behind the tab bar`).toBeGreaterThanOrEqual(0);
}

/** Text under 4.5:1 on the nearest solid colour behind it. */
export function lowContrast(where: string): string[] {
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

/** The size of a picture, and its colour at one point. WebKit unpacks pictures on the side and copies nothing until that is done, so ask with expect.poll. */
export const look = (picture: Locator, x: number, y: number) =>
  picture.evaluate(
    (image: HTMLImageElement, [x, y]) => {
      const pen = document.createElement('canvas').getContext('2d')!;
      pen.drawImage(image, -x, -y);
      const [red, , blue, solid] = pen.getImageData(0, 0, 1, 1).data;
      return { size: [image.naturalWidth, image.naturalHeight], color: !solid ? 'nothing' : red > 200 && blue < 60 ? 'red' : `${red} ${blue}` };
    },
    [x, y],
  );
