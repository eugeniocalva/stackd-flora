import { expect, test } from 'vitest';
import { framed, SIDE } from './shrink.ts';

const AT = [0, 1, 2, 959, 31337, 100001, 153602, 204800, 250003, 307199];
/** What Pillow 13 makes of the same pattern at these places. The model was trained on photos made smaller by Pillow. */
const PILLOW: [side: number, values: number[]][] = [
  [300, [187, 195, 111, 71, 211, 153, 161, 128, 228, 94]],
  [448, [27, 192, 80, 133, 140, 125, 80, 114, 153, 156]],
  [701, [190, 154, 53, 136, 85, 106, 87, 54, 127, 138]],
  [1200, [129, 140, 146, 116, 124, 140, 112, 116, 76, 140]],
];

function pattern(side: number): Uint8ClampedArray {
  const photo = new Uint8ClampedArray(side * side * 4).fill(255);
  for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) photo.set([(x * 7 + y * 3) % 256, (x * x + y * 5) % 251, (x * y) % 241], (y * side + x) * 4);
  return photo;
}

test.each(PILLOW)('a photo of %i pixels becomes as small as it was for the training', (side, values) => {
  const small = framed(pattern(side), side);
  expect(small.length).toBe(SIDE * SIDE * 3);
  // Rounding may differ by one.
  values.forEach((value, i) => expect(Math.abs(small[AT[i]] - value), `at ${AT[i]}`).toBeLessThanOrEqual(1));
});
