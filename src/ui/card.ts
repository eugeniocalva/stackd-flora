// Draws the picture cards you share. Only your own photos: the ones of the library belong to others.
import { photoData } from '../store/photos.ts';

const [WIDTH, HEIGHT] = [1080, 1350];
const EDGE = 72;
const PAPER = '#f4f7f2';
const LEAF = '#e0eee3';
const INK = '#17211b';
const SOFT = '#45584b';
const GREEN = '#1f5c3a';

export interface CardPlant {
  name: string;
  /** Scientific name, in italics. */
  species?: string;
  cultivar?: string;
  /** The id of your photo. */
  photo?: string;
}
export type Card = { kind: 'plant'; plant: CardPlant; line?: string; by: string } | { kind: 'list'; title: string; plants: CardPlant[]; more?: string; by: string };
/** Plants on the card of a list. */
export const MOST = 8;

const picture = (src: string) =>
  new Promise<HTMLImageElement | undefined>((done) => {
    const image = new Image();
    image.onload = () => done(image);
    image.onerror = () => done(undefined);
    image.src = src;
  });
const photoOf = async (id?: string) => {
  const src = id && (await photoData(id));
  return src ? picture(src) : undefined;
};

type Pen = CanvasRenderingContext2D;
const display = (size: number) => `700 ${size}px Manrope, system-ui, sans-serif`;
const body = (size: number, weight = 400, style = '') => `${style} ${weight} ${size}px Inter, system-ui, sans-serif`.trim();

/** Fills a box with the middle of a picture. */
function cover(pen: Pen, image: HTMLImageElement, x: number, y: number, width: number, height: number, round = 0) {
  const { naturalWidth: w, naturalHeight: h } = image;
  const scale = Math.max(width / w, height / h);
  pen.save();
  pen.beginPath();
  pen.roundRect(x, y, width, height, round);
  pen.clip();
  pen.drawImage(image, x + (width - w * scale) / 2, y + (height - h * scale) / 2, w * scale, h * scale);
  pen.restore();
}

/** The leaf that stands for a plant without a photo, on its own green. */
function leaf(pen: Pen, x: number, y: number, width: number, height: number, round = 0) {
  const size = Math.min(width, height) * 0.62;
  pen.save();
  pen.fillStyle = LEAF;
  pen.beginPath();
  pen.roundRect(x, y, width, height, round);
  pen.fill();
  pen.translate(x + (width - size) / 2, y + (height - size) / 2);
  pen.scale(size / 64, size / 64);
  pen.lineCap = 'round';
  pen.fillStyle = '#2f7a4f';
  pen.fill(new Path2D('M32 3c20 12 24 40 0 58C8 43 12 15 32 3Z'));
  pen.strokeStyle = '#6fae84';
  pen.lineWidth = 3;
  pen.stroke(new Path2D('M29 20c-4-1-6-2-8-4M29 31c-5-1-8-3-11-5M29 42c-5-1-7-3-10-5M35 20c4-1 6-2 8-4M35 31c5-1 8-3 11-5M35 42c5-1 7-3 10-5'));
  pen.strokeStyle = '#1d5a37';
  pen.lineWidth = 2;
  pen.stroke(new Path2D('M32 6v52'));
  pen.restore();
}

/** Ends in … when it is too long. */
function cut(pen: Pen, words: string, width: number): string {
  if (pen.measureText(words).width <= width) return words;
  const letters = [...words];
  while (letters.length && pen.measureText(`${letters.join('')}…`).width > width) letters.pop();
  return `${letters.join('').trimEnd()}…`;
}
/** At most two lines. */
function wrap(pen: Pen, words: string, width: number): string[] {
  let first = '';
  const all = words.split(/\s+/);
  while (all.length && pen.measureText(`${first} ${all[0]}`.trim()).width <= width) first = `${first} ${all.shift()}`.trim();
  if (!first) return [cut(pen, words, width)]; // one very long word
  return all.length ? [first, cut(pen, all.join(' '), width)] : [first];
}

const kindOf = ({ name, species, cultivar }: CardPlant) => ({ species: species === name ? undefined : species, cultivar });

/** The scientific name in italics, then the cultivar upright, as growers write it. */
function kind(pen: Pen, plant: CardPlant, x: number, y: number, size: number, width: number) {
  const { species, cultivar } = kindOf(plant);
  pen.fillStyle = SOFT;
  let used = 0;
  if (species) {
    pen.font = body(size, 400, 'italic');
    const words = cut(pen, species, width);
    pen.fillText(words, x, y);
    used = pen.measureText(`${words} `).width;
  }
  if (cultivar && width - used > size * 3) {
    pen.font = body(size);
    pen.fillText(cut(pen, cultivar, width - used), x + used, y);
  }
}

function signed(pen: Pen, logo: HTMLImageElement | undefined, by: string) {
  const y = HEIGHT - EDGE;
  if (logo) pen.drawImage(logo, EDGE, y - 44, 52, 52);
  pen.fillStyle = GREEN;
  pen.font = body(32, 600);
  pen.fillText(by, EDGE + 68, y - 6);
}

export async function drawCard(card: Card): Promise<Blob> {
  const logo = await picture('/icon.svg');
  // A canvas does not wait for fonts, so have them here first, also the letters outside of plain English.
  const words = JSON.stringify(card);
  await Promise.all([display(72), body(40), body(40, 600)].map((font) => document.fonts.load(font, words))).catch(() => {});
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [WIDTH, HEIGHT];
  const pen = canvas.getContext('2d')!;
  pen.imageSmoothingQuality = 'high';
  pen.fillStyle = PAPER;
  pen.fillRect(0, 0, WIDTH, HEIGHT);
  const inner = WIDTH - 2 * EDGE;

  if (card.kind === 'plant') {
    const { plant, line } = card;
    const top = 930;
    const photo = await photoOf(plant.photo);
    if (photo) cover(pen, photo, 0, 0, WIDTH, top);
    else leaf(pen, 0, 0, WIDTH, top);
    pen.font = display(72);
    const lines = wrap(pen, plant.name, inner);
    pen.fillStyle = INK;
    let y = top + 108;
    for (const one of lines) {
      pen.fillText(one, EDGE, y);
      y += 82;
    }
    y -= 18;
    const { species, cultivar } = kindOf(plant);
    if (species || cultivar) {
      kind(pen, plant, EDGE, y, 40, inner);
      y += 56;
    }
    if (line) {
      pen.fillStyle = SOFT;
      pen.font = body(34);
      pen.fillText(cut(pen, line, inner), EDGE, y);
    }
  } else {
    pen.fillStyle = INK;
    pen.font = display(72);
    pen.fillText(cut(pen, card.title, inner), EDGE, 150);
    for (const [i, plant] of card.plants.slice(0, MOST).entries()) {
      const y = 210 + i * 122;
      const photo = await photoOf(plant.photo && `${plant.photo}-small`);
      if (photo) cover(pen, photo, EDGE, y, 98, 98, 24);
      else leaf(pen, EDGE, y, 98, 98, 24);
      const x = EDGE + 126;
      const { species, cultivar } = kindOf(plant);
      pen.fillStyle = INK;
      pen.font = body(40, 600);
      pen.fillText(cut(pen, plant.name, inner - 126), x, y + (species || cultivar ? 44 : 63));
      kind(pen, plant, x, y + 86, 30, inner - 126);
    }
    if (card.more) {
      pen.fillStyle = SOFT;
      pen.font = body(32);
      const wide = pen.measureText(card.more).width;
      pen.fillText(card.more, WIDTH - EDGE - wide, HEIGHT - EDGE - 6);
    }
  }
  signed(pen, logo, card.by);
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.9));
  canvas.width = 0; // iOS counts canvases against a limit
  if (!blob) throw new Error('Could not draw the card');
  return blob;
}
