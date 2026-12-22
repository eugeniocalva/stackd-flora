// Draws the iPhone app icon and launch pictures from public/icon.svg.
//   node tools/icons.mjs
// Run it only when the logo changes; the PNGs it writes are kept in the project.
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const assets = 'ios/App/App/Assets.xcassets/';
const svg = readFileSync('public/icon.svg', 'utf8');
const square = svg.replace(' rx="27"', ''); // iOS rounds the corners itself
const logo = (background, layers, sprout) =>
  svg
    .replace(/<rect[^>]*\/>/, '')
    .replaceAll('#8fd3a2', sprout)
    .replaceAll('#1f5c3a', background)
    .replaceAll('#f4f7f2', layers);

const browser = await chromium.launch();
const page = await browser.newPage();
async function draw(file, size, background, art, width) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(
    `<style>*{margin:0}body{background:${background};display:grid;place-items:center;height:100vh}svg{width:${width}px;display:block}</style>${art}`,
  );
  const png = await page.screenshot({ type: 'png' });
  // Byte 25 is the PNG colour type. App Store Connect refuses an app icon with
  // a transparency channel, so only 2 (plain RGB) will do.
  if (png[25] !== 2) throw new Error(`${file} has a transparency channel`);
  writeFileSync(assets + file, png);
  console.log(file, size, `${Math.round(png.length / 1024)} KB`);
}

await draw('AppIcon.appiconset/AppIcon-512@2x.png', 1024, '#1f5c3a', square, 1024);
await draw('Splash.imageset/splash-light.png', 2732, '#ffffff', logo('#ffffff', '#1f5c3a', '#2f7a4f'), 560);
await draw('Splash.imageset/splash-dark.png', 2732, '#000000', logo('#000000', '#8fd3a2', '#4f9f70'), 560);
await browser.close();
