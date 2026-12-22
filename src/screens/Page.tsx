import { ArrowLeft } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';
import { text } from '../text/en.ts';

/** A page opened from the library. Its title takes the focus, so VoiceOver starts there. */
export function Page({ title, back, picture, children }: { title: ReactNode; back: () => void; picture?: ReactNode; children: ReactNode }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current!.focus({ preventScroll: true }), []);
  return (
    <article>
      <button type="button" className="back" aria-label={text.back} onClick={back}>
        <ArrowLeft aria-hidden />
      </button>
      {picture}
      <h1 ref={heading} tabIndex={-1}>
        {title}
      </h1>
      {children}
    </article>
  );
}

/** One line of a list of links. They open in Safari, so the app stays where it is. */
export function OutLink({ href, name, more }: { href: string; name: string; more?: string }) {
  return (
    <li>
      <a href={href} target="_blank" rel="noreferrer">
        <span className="name">{name}</span>
        {more && <span className="meta">{more}</span>}
      </a>
    </li>
  );
}
