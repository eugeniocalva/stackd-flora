// Makes a photo as small as the plant model wants it, with the same steps as when the model was trained.

/** The side of the square the model looks at, and the two steps on the way there. */
export const SIDE = 320;
const FIRST = 448;
const THEN = 366;

/** How much a pixel counts, by its distance from the middle of the new one. It reaches as far as the number says. */
type Filter = [reach: number, weight: (distance: number) => number];
const even: Filter = [0.5, (distance) => (distance > -0.5 && distance <= 0.5 ? 1 : 0)];
const slope: Filter = [1, (distance) => Math.max(0, 1 - Math.abs(distance))];

/** A square photo, as red, green, blue and see-through from 0 to 255, becomes the model's square without the last. */
export function framed(photo: ArrayLike<number>, side: number): Float32Array {
  let square = new Float32Array(side * side * 3);
  for (let from = 0, to = 0; to < square.length; from += 4) for (let i = 0; i < 3; i++) square[to++] = photo[from + i];
  if (side > FIRST) {
    square = resized(square, side, FIRST, even);
    side = FIRST;
  }
  square = resized(square, side, THEN, slope);
  const edge = (THEN - SIDE) / 2;
  const middle = new Float32Array(SIDE * SIDE * 3);
  for (let row = 0; row < SIDE; row++) {
    const start = ((row + edge) * THEN + edge) * 3;
    middle.set(square.subarray(start, start + SIDE * 3), row * SIDE * 3);
  }
  return middle;
}

/** First every row, then every column: twice the same work, with the picture turned over in between. */
const resized = (square: Float32Array, from: number, to: number, filter: Filter) => rows(rows(square, from, from, to, filter), to, from, to, filter);

/** Each row gets `to` pixels instead of `from`, and becomes a column. */
function rows(picture: Float32Array, height: number, from: number, to: number, [reach, weight]: Filter): Float32Array<ArrayBuffer> {
  // After the first turn the rows are as many as the new width, and as long as the old height.
  const scale = from / to;
  const wide = Math.max(1, scale);
  const turned = new Float32Array(to * height * 3);
  for (let x = 0; x < to; x++) {
    const middle = (x + 0.5) * scale;
    const start = Math.max(0, Math.floor(middle - reach * wide + 0.5));
    const end = Math.min(from, Math.floor(middle + reach * wide + 0.5));
    const weights: number[] = [];
    for (let at = start; at < end; at++) weights.push(weight((at + 0.5 - middle) / wide));
    const all = weights.reduce((a, b) => a + b, 0);
    for (let y = 0; y < height; y++) {
      const row = (y * from + start) * 3;
      for (let i = 0; i < 3; i++) {
        let sum = 0;
        for (let k = 0; k < weights.length; k++) sum += weights[k] * picture[row + k * 3 + i];
        turned[(x * height + y) * 3 + i] = Math.round(sum / all); // as a picture file would hold it
      }
    }
  }
  return turned;
}
