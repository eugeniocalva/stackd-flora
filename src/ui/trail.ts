import { flushSync } from 'react-dom';
import { slide } from './motion.ts';

/** Pages opened on top of a list, each with how far down the one below it was scrolled. */
export type Trail<Page> = { page: Page; scroll: number }[];

/** Opening a page starts at its top. Back returns to the same place, with the focus on what opened it. */
export function walk<Page>(trail: Trail<Page>, change: (trail: Trail<Page>) => void, idOf: (page: Page) => string) {
  return {
    /** What else changes with it goes in `too`: before that, the page you leave would show it. */
    open(page: Page, too?: () => void) {
      const scroll = scrollY;
      slide('in', () => {
        flushSync(() => {
          change([...trail, { page, scroll }]);
          too?.();
        });
        scrollTo(0, 0);
      });
    },
    back() {
      const { page, scroll } = trail.at(-1)!;
      slide('back', () => {
        flushSync(() => change(trail.slice(0, -1)));
        scrollTo(0, scroll);
        document.querySelector<HTMLElement>(`main [data-opens="${CSS.escape(idOf(page))}"]`)?.focus({ preventScroll: true });
      });
    },
  };
}
