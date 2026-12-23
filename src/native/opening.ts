// The opening page: the stack and the name, then a plant grows, then the app appears (index.html).
// An iPhone shows a picture of its first moment while Flora loads, and keeps that until this page is drawn.
import { Capacitor } from '@capacitor/core';
import { SplashScreen } from '@capacitor/splash-screen';
import { openedGarden } from '../store/garden.ts';

const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
const frame = () => new Promise<number>((drawn) => requestAnimationFrame(drawn));
/** As long as the plant takes in index.html, and a moment to see the whole logo. */
const GROWS = 950;
/** With Reduce Motion the whole logo is there at once, so only the moment. */
const STANDS = 400;
/** The fades in index.html, and a little more so their end is not cut off. */
const LEAVES = 450;

/** Waits until two frames follow each other without a hitch: the page is drawn, and the app behind it has done its work. */
async function calm() {
  const end = performance.now() + 1000;
  let before = await frame();
  for (let now = await frame(); now - before > 50 && now < end; now = await frame()) before = now;
}

/** Every wait has an end, so the app can never stay behind the logo. */
export async function open(): Promise<void> {
  const page = document.getElementById('opening')!;
  await Promise.race([openedGarden(), wait(2000)]); // so Today has its plants when it appears
  await calm();
  await Promise.race([document.fonts.ready, wait(2000)]); // and its text does not change its look by then
  if (Capacitor.isNativePlatform()) {
    // At once: a fade would lie over the growing plant. For this first picture the plugin takes the time
    // from launchFadeOutDuration in capacitor.config.json.
    await Promise.race([SplashScreen.hide({ fadeOutDuration: 0 }).catch(() => {}), wait(1000)]);
  }
  page.classList.add('grow');
  await wait(matchMedia('(prefers-reduced-motion: reduce)').matches ? STANDS : GROWS);
  page.classList.add('leave');
  await wait(LEAVES);
  page.remove();
}
