import type { CSSProperties } from 'react';
import { Cloud, CloudSun, Moon, Sun, SunMedium } from 'lucide-react';
import { BANDS, bandOf, placeInBand, type Band } from '../engine/light.ts';
import type { Care } from '../library/types.ts';
import { text } from '../text/en.ts';

export const BAND_ICONS: Record<Band, typeof Sun> = { dark: Moon, low: Cloud, medium: CloudSun, bright: SunMedium, direct: Sun };

type Props =
  | { lux: number | undefined; counts?: never; care?: Pick<Care, 'light' | 'copes'> }
  | { lux?: never; counts: Record<Band, number>; care?: never }
  | { lux?: never; counts?: never; care: Pick<Care, 'light' | 'copes'> };

const within = ([from, to]: [Band, Band], band: Band) => BANDS.indexOf(from) <= BANDS.indexOf(band) && BANDS.indexOf(band) <= BANDS.indexOf(to);

/** The five light bands. `lux` marks one reading, `counts` shows readings per band, `care` shows what a plant likes, also together with a reading. */
export function LightScale({ lux, counts, care }: Props) {
  return (
    // A marked reading and a plant's wishes are always written next to the scale as well.
    <ul className="scale" aria-hidden={!counts}>
      {BANDS.map((band) => {
        const here = lux !== undefined && bandOf(lux) === band;
        const style = here ? ({ '--at': `${placeInBand(lux) * 100}%` } as CSSProperties) : undefined;
        const wish = care && (within(care.light, band) ? 'best' : within(care.copes, band) ? 'copes' : undefined);
        return (
          <li key={band} className={!care && (here || counts?.[band]) ? 'on' : wish}>
            <i className={here ? 'marked' : undefined} style={style} />
            <span>{text.light.bands[band]}</span>
            {counts && <b>{counts[band]}</b>}
          </li>
        );
      })}
    </ul>
  );
}
