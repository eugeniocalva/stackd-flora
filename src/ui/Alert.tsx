import { CircleAlert } from 'lucide-react';
import type { ReactNode } from 'react';

/** Something went wrong, and what to do about it. */
export function Alert({ words: [title, more], children }: { words: readonly [string, string]; children?: ReactNode }) {
  return (
    <section className="card alert first" role="alert">
      <p className="head">
        <CircleAlert aria-hidden />
        {title}
      </p>
      <p>{more}</p>
      {children}
    </section>
  );
}
