// A page comes from the right and goes back there. The rest of what moves is in app.css.
let latest: ViewTransition | undefined;

/**
 * Slides to another page. `change` has to be done when it returns.
 * Before iOS 18, and with Reduce Motion, the page changes without the slide.
 */
export function slide(way: 'in' | 'back', change: () => void): void {
  // A page can be gone already, when its plant was deleted. Then there is nothing left that could go back.
  const gone = way === 'back' && !document.querySelector('main > article');
  if (gone || matchMedia('(prefers-reduced-motion: reduce)').matches || !('startViewTransition' in document)) return change();
  const root = document.documentElement;
  root.dataset.way = way; // app.css moves the pictures of the two pages by it
  const move = document.startViewTransition(change);
  latest = move;
  move.ready.catch(() => {}); // the next one came before it began, or the app is not on the screen
  void move.finished.finally(() => {
    if (latest === move) delete root.dataset.way;
  });
}
