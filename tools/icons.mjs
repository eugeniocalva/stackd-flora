// Draws the iPhone app icons from public/icon.svg and the launch pictures from the opening page in index.html.
//   node tools/icons.mjs
// Run it only when the logo or that page changes; the PNGs it writes are kept in the project.
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const assets = 'ios/App/App/Assets.xcassets/';
const icon = readFileSync('public/icon.svg', 'utf8').replace(' rx="27"', ''); // iOS rounds the corners itself
const [GREEN, LAYERS, PLANT] = ['#1f5c3a', '#f4f7f2', '#8fd3a2'];
const bare = icon.replace(/<rect[^>]*\/>/, '');
// Without a background the gaps between the layers have to be holes. Painted, they show as dark outlines.
const withHoles = bare.replace(/<g fill="#f4f7f2"[\s\S]*?<\/g>/, (layers) =>
  `<mask id="gaps">${layers.replaceAll(GREEN, '#000').replaceAll(LAYERS, '#fff')}</mask><path mask="url(#gaps)" fill="${LAYERS}" d="M0 0h90v100H0Z"/>`);
if (withHoles === bare) throw new Error('public/icon.svg has no layers to cut the gaps from');

const browser = await chromium.launch();
const page = await browser.newPage();
async function draw(file, size, html, { clear = false, dark = false } = {}) {
  await page.setViewportSize({ width: size, height: size });
  await page.emulateMedia({ colorScheme: dark ? 'dark' : 'light' });
  await page.setContent(html);
  const png = await page.screenshot({ type: 'png', omitBackground: clear });
  // Byte 25 is the PNG colour type. App Store Connect refuses an app icon with
  // a transparency channel, so only 2 (plain RGB) will do. The dark one needs it.
  if ((png[25] === 6) !== clear) throw new Error(`${file} has the wrong kind of background`);
  writeFileSync(assets + file, png);
  console.log(file, size, `${Math.round(png.length / 1024)} KB`);
}

const full = (art, background = 'transparent') => `<style>*{margin:0}body{background:${background}}svg{display:block;width:100vw}</style>${art}`;
await draw('AppIcon.appiconset/AppIcon-512@2x.png', 1024, full(icon));
// iOS puts its own dark background behind this one, and colours the grey one itself.
await draw('AppIcon.appiconset/AppIcon-512@2x-dark.png', 1024, full(withHoles), { clear: true });
await draw('AppIcon.appiconset/AppIcon-512@2x-tinted.png', 1024, full(bare.replaceAll(GREEN, '#000000').replaceAll(PLANT, '#b4b4b4').replaceAll(LAYERS, '#ffffff'), '#000000'));

const start = readFileSync('index.html', 'utf8');
const opening = `<style>body{margin:0}</style>${start.match(/<style>[\s\S]*<\/style>/)[0]}${start.match(/<div id="opening"[\s\S]*(?=<div id="root")/)[0]}`;
await draw('Splash.imageset/splash-light.png', 2732, opening);
await draw('Splash.imageset/splash-dark.png', 2732, opening, { dark: true });
await browser.close();
