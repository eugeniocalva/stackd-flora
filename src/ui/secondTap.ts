// A moment after a tap, something else may lie under your thumb: another plant, Undo, or the
// Delete of "Delete this plant?". The second tap of a double tap must not count for that.
const SOON = 400; // milliseconds between the two
const NEAR = 30; // pixels a thumb strays in between

export function ignoreSecondTaps(): void {
  let touch = false;
  let first: MouseEvent | undefined;
  window.addEventListener('pointerdown', ({ pointerType }) => (touch = pointerType === 'touch'), true);
  window.addEventListener(
    'click',
    (tap) => {
      const { clientX: x, clientY: y } = tap;
      // A mouse counts its clicks (detail), a thumb does not. VoiceOver and keys do neither, so they always count.
      if (first && (touch || tap.detail > 1) && tap.timeStamp - first.timeStamp < SOON && Math.hypot(x - first.clientX, y - first.clientY) < NEAR) {
        const before = first.target as Element;
        const now = document.elementFromPoint(x, y);
        if (!before.contains(now) && !now?.contains(before)) {
          tap.preventDefault();
          tap.stopImmediatePropagation();
          return;
        }
      }
      first = tap;
    },
    true, // before the app hears of it
  );
}
