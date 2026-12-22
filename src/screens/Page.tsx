import { ArrowLeft } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';
import { text } from '../text/en.ts';

interface Props {
  title: ReactNode;
  back: () => void;
  /** A round button across from Back. */
  action?: ReactNode;
  picture?: ReactNode;
  children: ReactNode;
}

/** A page opened from a list. Its title takes the focus, so VoiceOver starts there. */
export function Page({ title, back, action, picture, children }: Props) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current!.focus({ preventScroll: true }), []);
  return (
    <article>
      <div className="over">
        <button type="button" className="round" aria-label={text.back} onClick={back}>
          <ArrowLeft aria-hidden />
        </button>
        {action}
      </div>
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
