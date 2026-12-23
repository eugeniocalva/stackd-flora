// Follows the text size chosen in the iPhone's Settings. A web view does not do that by itself,
// but it knows Apple's own text style, so Flora measures that and grows along.
import { Capacitor } from '@capacitor/core';

/** Apple's body text at the size nobody changed. */
const USUAL = 17;
/** Above this, words no longer fit the width of a small iPhone. */
export const LARGEST = 1.6;

export const scaleOf = (body: number): number => Math.min(LARGEST, Math.max(1, body / USUAL)) || 1;

export function followTextSize(): void {
  if (Capacitor.getPlatform() !== 'ios') return;
  const probe = document.createElement('span');
  probe.style.cssText = 'font: -apple-system-body; position: absolute; visibility: hidden';
  document.body.append(probe);
  const fit = () => {
    document.documentElement.style.fontSize = `${scaleOf(parseFloat(getComputedStyle(probe).fontSize)) * 100}%`;
  };
  fit();
  // It can only change while Flora is in the background, in Settings or the Control Centre.
  document.addEventListener('visibilitychange', () => document.hidden || fit());
  window.addEventListener('focus', fit);
}
