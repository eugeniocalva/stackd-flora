// What moves, in every picture the browser paints: sheets, Today after an answer, buttons, and the plants on a photo.
import { expect, test, type Page } from '@playwright/test';
import { openHome } from './garden.ts';
import { tab } from './helpers.ts';

// GitHub keeps what was painted here even when all is well: WebKit is nowhere else to be looked at.
test.use({ trace: process.env.CI ? 'on' : 'off' });

const back = (page: Page) => page.getByRole('button', { name: 'Back', exact: true });
const row = (page: Page, name: string) => page.locator('main .row', { hasText: name });
const heading = (page: Page) => page.locator('main h1');

/** Names everything that moves while this happens, and waits until it stands still again. */
async function moves(page: Page, act: () => Promise<unknown>): Promise<string[]> {
  await page.evaluate(() => {
    const found = new Set<string>();
    Object.assign(window, { found });
    addEventListener('animationstart', ({ animationName }) => found.add(animationName), true);
    addEventListener('transitionrun', ({ propertyName }) => found.add(propertyName), true);
  });
  await act();
  await page.waitForTimeout(100);
  await page.waitForFunction(() => !document.getAnimations().length);
  return page.evaluate(() => [...(window as unknown as { found: Set<string> }).found].sort());
}

test('a closed sheet slides down with what you typed, and is only something to look at', async ({ page }) => {
  await openHome(page);
  await tab(page, 'Plants').click();
  await page.getByRole('button', { name: /Living room/ }).click();
  await page.getByRole('dialog').getByRole('textbox').fill('Lounge');
  await page.addStyleTag({ content: '.leaving, .leaving::before, .leaving * { animation-duration: 3s !important }' }); // time to look at it
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
  const leaving = page.locator('.leaving');
  await expect(leaving.locator('input').first()).toHaveValue('Lounge');
  await expect(page.getByRole('dialog')).toHaveCount(0); // VoiceOver does not find it
  await expect(page.getByRole('button', { name: /Living room/ })).toBeFocused();
  await tab(page, 'Library').click(); // what lies under it works at once
  await expect(heading(page)).toHaveText('Plant library');
  await expect(leaving).toHaveCount(1);
  await expect(leaving).toHaveCount(0);
});

test('after an answer, the next question and the note come in together, softly', async ({ page }) => {
  await openHome(page);
  await expect(page.locator('#opening')).toHaveCount(0); // nobody can answer before
  for (let answer = 1; answer <= 6; answer++) {
    await expect(page.locator('[data-next]')).toContainText('Olive'); // Undo has brought it back, and its answers wait a moment
    await expect(page.locator('.ask .btn').first()).toHaveAttribute('aria-disabled', 'false');
    const seen = await page.evaluate(async () => {
      // The browser's own frames. The test clock replaces them with a timer, and between two frames WebKit
      // can still give an old value that is never painted.
      const { requestAnimationFrame: frame } = (window as unknown as { __pwClock: { builtins: Window } }).__pwClock.builtins;
      const pictures: { question: number; note: number }[] = [];
      const strength = (part: string) => Number(document.querySelector(part) && getComputedStyle(document.querySelector(part)!).opacity);
      const first = document.querySelector('[data-next]')!.textContent;
      document.querySelector<HTMLElement>('.ask .btn')!.click();
      for (let i = 0, whole = 0; i < 600 && whole < 20; i++) {
        await new Promise((next) => frame(next));
        if (document.querySelector('[data-next]')!.textContent === first) continue;
        pictures.push({ question: strength('.ask'), note: strength('.noted') });
        if (pictures.at(-1)!.question === 1) whole++; // a little longer, to see whether it stays
      }
      return pictures;
    });
    expect(seen.length, `answer ${answer}`).toBeGreaterThan(20);
    expect(seen[0].question, `answer ${answer}`).toBeLessThan(1); // it once showed whole for a moment, then left and came in again
    const odd = seen.filter(({ question, note }, i) => Math.abs(note - question) > 0.05 || question < (seen[i - 1]?.question ?? 0) - 0.01);
    expect(odd, `answer ${answer}: ${JSON.stringify(seen)}`).toEqual([]);
    if (answer < 6) await page.getByRole('button', { name: 'Undo' }).click();
  }
  // Coming back to Today, nothing has changed.
  await tab(page, 'Library').click();
  expect(await moves(page, () => tab(page, 'Today').click())).not.toContain('arrive');
});

test('what you press goes in a little', async ({ page }) => {
  await openHome(page);
  await tab(page, 'Plants').click();
  await row(page, 'Olive').click();
  const pressed = async (part: string) => {
    const one = page.locator(part).first();
    await one.click({ trial: true });
    const { x, y, width, height } = (await one.boundingBox())!;
    await page.mouse.move(x + width / 2, y + height / 2);
    await page.mouse.down();
    await expect.poll(async () => ((await one.boundingBox())!.width / width).toFixed(2), part).toBe('0.96');
    await page.mouse.move(x + width / 2, 0); // let go beside it, so nothing opens
    await page.mouse.up();
  };
  for (const part of ['.round', 'main .btn', '.tab', '.fab']) await pressed(part);
  await tab(page, 'Library').click();
  await pressed('button.chip');
});

test('the plants on a photo arrive one after another, and only once', async ({ page }) => {
  await openHome(page);
  await tab(page, 'Library').click();
  await page.evaluate(() => {
    const starts: string[] = [];
    Object.assign(window, { starts });
    addEventListener('animationstart', ({ animationName }) => animationName === 'arrive' && starts.push(animationName), true);
  });
  await page.getByLabel('Recognise by photo').setInputFiles('public/plants/monstera-deliciosa.webp');
  const plants = page.locator('.matches > li');
  await expect(plants.first()).toBeVisible();
  const count = await plants.count();
  expect(count).toBeGreaterThan(1);
  expect(await plants.evaluateAll((all) => all.map((one) => getComputedStyle(one).animationDelay))).toEqual(['0s', '0.04s', '0.08s'].slice(0, count));
  const started = () => page.evaluate(() => (window as unknown as { starts: string[] }).starts.length);
  await expect.poll(started).toBe(count);
  await plants.first().getByRole('button').click();
  await back(page).click();
  await expect(plants.first().getByRole('button')).toBeFocused();
  await page.waitForTimeout(400);
  expect(await started()).toBe(count);
});

test('with Reduce Motion nothing moves', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openHome(page);
  await expect(page.locator('#opening')).toHaveCount(0);
  await expect(page.locator('.ask .btn').first()).toHaveAttribute('aria-disabled', 'false');
  const nothing = async (act: () => Promise<unknown>) => expect(await moves(page, act)).toEqual([]);
  await nothing(() => page.locator('.ask .btn').first().click());
  await nothing(() => tab(page, 'Plants').click());
  await nothing(() => row(page, 'Monstera').click());
  await nothing(() => back(page).click());
  await nothing(() => tab(page, 'Add a plant').click());
  await nothing(() => page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click());
  await expect(page.locator('.leaving')).toHaveCount(0);
  await expect(heading(page)).toHaveText('Your plants');
});
