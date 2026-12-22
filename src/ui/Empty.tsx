import type { ReactNode } from 'react';
import { text } from '../text/en.ts';

/** What a screen shows before it has anything to show, and what will change that: you, or a later version. */
export function Empty({ drawing, title, more, phase, children }: { drawing: ReactNode; title: string; more: string; phase?: string; children?: ReactNode }) {
  return (
    <section className="card empty">
      <span className="tile big">{drawing}</span>
      <h2 className="name">{title}</h2>
      <p className="meta">{more}</p>
      {phase && <span className="chip">{text.comesIn(phase)}</span>}
      {children}
    </section>
  );
}

const veins = { fill: 'none', strokeLinecap: 'round' } as const;

export const Monstera = () => (
  <svg viewBox="0 0 64 64" aria-hidden>
    <path d="M32 15V3" stroke="var(--leaf-line)" strokeWidth="3" strokeLinecap="round" />
    <path fill="var(--leaf)" d="M32 13C27 5 7 7 7 26c0 16 14 26 25 35 11-9 25-19 25-35C57 7 37 5 32 13Z" />
    <path fill="var(--color-primary-bg)" d="M4 22l19 7L5 32ZM6 40l19-3-14 10ZM15 52l13-6-7 11ZM60 22l-19 7 18 3ZM58 40l-19-3 14 10ZM49 52l-13-6 7 11Z" />
    <path {...veins} d="M32 15v42" stroke="var(--leaf-line)" strokeWidth="2" />
    <path fill="var(--leaf-2)" d="M15 17c4-4 9-4 12-1-4 2-8 3-12 1ZM45 35c3-1 6-1 8 0-2 3-5 3-8 0ZM26 34c2 2 3 5 3 8-3-1-4-5-3-8Z" />
  </svg>
);

export const SnakePlant = () => (
  <svg viewBox="0 0 64 64" aria-hidden>
    <g fill="var(--leaf)" stroke="var(--leaf-2)" strokeWidth="2" strokeLinejoin="round">
      <path d="M20 60C10 44 10 28 13 14c7 12 12 28 12 46Z" />
      <path d="M44 60c10-14 11-28 8-40-7 10-13 24-13 40Z" />
      <path d="M27 60C23 40 25 20 31 4c7 16 9 36 6 56Z" />
    </g>
  </svg>
);

export const Calathea = () => (
  <svg viewBox="0 0 64 64" aria-hidden>
    <path fill="var(--leaf)" d="M32 3c20 12 24 40 0 58C8 43 12 15 32 3Z" />
    <path
      {...veins}
      stroke="var(--leaf-2)"
      strokeWidth="3"
      d="M29 20c-4-1-6-2-8-4M29 31c-5-1-8-3-11-5M29 42c-5-1-7-3-10-5M35 20c4-1 6-2 8-4M35 31c5-1 8-3 11-5M35 42c5-1 7-3 10-5"
    />
    <path {...veins} d="M32 6v52" stroke="var(--leaf-line)" strokeWidth="2" />
  </svg>
);
