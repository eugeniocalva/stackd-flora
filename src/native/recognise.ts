// Looks at a photo of a plant with a model that runs on the phone itself. The photo goes nowhere.
import { loadAndCompile, loadLiteRt, Tensor, unloadLiteRt } from '@litertjs/core';
import { framed, SIDE } from '../engine/shrink.ts';

const FILES = '/recognise/';

/** How the model was made: which names it knows, and where in its file the weights of each name are. */
interface Names {
  width: number;
  weights: number;
  bias: number;
  /** A 1 for each name that people keep indoors, as the maker of the model sees it. */
  indoor: string;
  names: string[];
}

/** The plants Flora taught it, by tools/teach.mjs: the weights of each, one after the other, and then their biases. */
interface Taught {
  names: string[];
  rows: string;
}

export interface Eye {
  /** Scientific names, the taught ones last. */
  names: string[];
  /** Which of them people keep indoors. */
  indoor: boolean[];
  /** What the model sees in this photo, as numbers. Two photos of one plant give similar ones. */
  look: (photo: HTMLImageElement) => Promise<Float32Array>;
  /** How likely each name is, all together 1. */
  name: (seen: Float32Array) => Float32Array;
  /** Gives the memory back. */
  close: () => void;
}

/** Takes a moment and some memory, so only open it for someone who has a photo. */
export async function openEye(): Promise<Eye> {
  // One variant for every iPhone, so all of them run what the tests ran.
  const engine = loadLiteRt(`${FILES}litert_wasm_compat_internal.js`);
  try {
    return await start(engine);
  } catch (error) {
    // So the next try begins anew. The engine refuses to be unloaded halfway.
    await engine.catch(() => {});
    unloadLiteRt();
    throw error;
  }
}

async function start(engine: Promise<unknown>): Promise<Eye> {
  const [file, about, taught] = await Promise.all([
    fetch(`${FILES}plants.tflite`).then((answer) => answer.arrayBuffer()),
    fetch(`${FILES}names.json`).then((answer) => answer.json() as Promise<Names>),
    fetch(`${FILES}taught.json`).then((answer) => answer.json() as Promise<Taught>),
    engine,
  ]);
  const { width } = about;
  const more = Uint8Array.from(atob(taught.rows), (letter) => letter.charCodeAt(0)).buffer;
  const names = [...about.names, ...taught.names];
  const weights = joined(halves(file, about.weights, about.names.length * width), halves(more, 0, taught.names.length * width));
  const bias = joined(halves(file, about.bias, about.names.length), halves(more, taught.names.length * width * 2, taught.names.length));
  const model = await loadAndCompile(new Uint8Array(file), { accelerator: 'wasm' });
  return {
    names,
    indoor: names.map((_, i) => about.indoor[i] !== '0'),
    look: async (photo) => {
      const input = new Tensor(squareOf(photo), [1, SIDE, SIDE, 3]);
      try {
        const [output] = await model.run(input);
        const seen = Float32Array.from(output.toTypedArray() as Float32Array); // a copy, because the engine's memory goes away
        output.delete();
        return seen;
      } finally {
        input.delete();
      }
    },
    name: (seen) => {
      const scores = bias.slice();
      for (let at = 0, one = 0; one < scores.length; one++) for (let i = 0; i < width; i++) scores[one] += weights[at++] * seen[i];
      const best = scores.reduce((a, b) => Math.max(a, b));
      const shares = scores.map((score) => Math.exp(score - best));
      const all = shares.reduce((a, b) => a + b);
      return shares.map((share) => share / all);
    },
    close: () => {
      model.delete();
      unloadLiteRt();
    },
  };
}

/**
 * The middle of the photo, made smaller in the model's own steps. As red, green, blue from 0 to 255.
 * Not left to the canvas: each browser makes a photo smaller in its own way, and that changed some answers.
 */
function squareOf(photo: HTMLImageElement): Float32Array {
  const { naturalWidth: width, naturalHeight: height } = photo;
  const side = Math.min(width, height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = side;
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  context.drawImage(photo, Math.floor((width - side) / 2), Math.floor((height - side) / 2), side, side, 0, 0, side, side);
  const { data } = context.getImageData(0, 0, side, side);
  canvas.width = 0; // iOS counts them all against one limit until they are cleaned up
  return framed(data, side);
}

function joined(a: Float32Array, b: Float32Array): Float32Array {
  const both = new Float32Array(a.length + b.length);
  both.set(a);
  both.set(b, a.length);
  return both;
}

/** Numbers of 16 bits, which iOS 17 cannot read by itself. */
function halves(file: ArrayBuffer, start: number, count: number): Float32Array {
  const bits = new Uint16Array(file.slice(start, start + count * 2));
  return Float32Array.from(bits, (half) => {
    const sign = half & 0x8000 ? -1 : 1;
    const exponent = (half >> 10) & 31;
    const rest = half & 1023;
    return sign * (exponent ? 2 ** (exponent - 15) * (1 + rest / 1024) : 2 ** -14 * (rest / 1024));
  });
}
