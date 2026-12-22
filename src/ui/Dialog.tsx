import { useLayoutEffect, useRef, type ReactNode } from 'react';

interface Props {
  className: string;
  label: string;
  onClose: () => void;
  children: ReactNode;
}

/** The browser's own dialog: it keeps focus inside and gives it back when it closes. */
export function Dialog({ className, label, onClose, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={className}
      aria-label={label}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === ref.current) onClose(); // the backdrop, not the content
      }}
    >
      {children}
    </dialog>
  );
}
