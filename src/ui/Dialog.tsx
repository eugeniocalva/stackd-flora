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
    return () => dialog.close();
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
