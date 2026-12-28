import { useLayoutEffect, useRef, type ReactNode } from 'react';

interface Props {
  className: string;
  label: string;
  onClose: () => void;
  children: ReactNode;
}

/** The browser's own dialog: it keeps focus inside and gives it back when it closes. A part with `data-focus` has it first. */
export function Dialog({ className, label, onClose, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    dialog.querySelector<HTMLElement>('[data-focus]')?.focus();
    return () => {
      const { height } = dialog.getBoundingClientRect();
      const { scrollTop } = dialog;
      dialog.close();
      if (dialog.matches('.sheet')) queueMicrotask(() => slideDown(dialog, height, scrollTop)); // when React has taken it out
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className={className}
      aria-label={label}
      onCancel={(event) => {
        if (event.target !== ref.current) return; // closing the photo picker sends the same event from its field
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        // Above it is the backdrop. A tap between two fields also counts as a tap on the dialog, and must not close it.
        if (event.target === ref.current && event.clientY < ref.current.getBoundingClientRect().top) onClose();
      }}
    >
      {children}
    </dialog>
  );
}

/**
 * React takes a closed sheet away at once. This shows it for the moment it needs to slide down (app.css).
 * It is only something to look at by then: the page under it works again, and VoiceOver does not hear of it.
 */
function slideDown(sheet: HTMLDialogElement, height: number, scrollTop: number): void {
  // React is only trying things out while developing, or the sheet around it goes too and takes this one along.
  if (sheet.isConnected || sheet.parentElement?.closest('dialog')) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const layer = document.createElement('div');
  layer.className = 'leaving';
  layer.popover = 'manual'; // over every other sheet, without taking the focus
  layer.inert = true;
  layer.ariaHidden = 'true';
  sheet.style.height = `${height}px`;
  layer.append(sheet);
  document.body.append(layer);
  layer.showPopover();
  sheet.scrollTop = scrollTop;
  // Not getAnimations(): see motion.spec.ts for what that did to WebKit while a page slides.
  layer.addEventListener('animationend', ({ animationName }) => animationName === 'sink' && layer.remove());
}
