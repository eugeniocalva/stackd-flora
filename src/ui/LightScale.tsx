import type { CSSProperties } from 'react';
import { BANDS, bandOf, placeInBand, type Band } from '../engine/light.ts';
import { text } from '../text/en.ts';

/** The five light bands. `lux` marks one reading; `counts` shows readings per band. */
export function LightScale({ lux, counts }: { lux: number } & { counts?: never } | { lux?: never; counts: Record<Band, number> }) {
  return (
    // A marked reading always has its number and band written next to it.
    <ul className="scale" aria-hidden={lux !== undefined}>
      {BANDS.map((band) => {
        const here = lux !== undefined && bandOf(lux) === band;
        const style = here ? ({ '--at': `${placeInBand(lux) * 100}%` } as CSSProperties) : undefined;
        return (
          <li key={band} className={here || counts?.[band] ? 'on' : undefined}>
            <i className={here ? 'marked' : undefined} style={style} />
            <span>{text.light.bands[band]}</span>
            {counts && <b>{counts[band]}</b>}
          </li>
        );
      })}
    </ul>
  );
}
