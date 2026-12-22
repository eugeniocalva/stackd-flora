import { ChevronRight } from 'lucide-react';
import { smallPhotoOf } from '../library/photos.ts';
import type { Guide } from '../library/types.ts';

/** Each row has its guide's id, so Back can return to it. */
export function GuideRows({ guides, open }: { guides: Guide[]; open: (guide: Guide) => void }) {
  return (
    <ul className="card rows">
      {guides.map((guide) => (
        <li key={guide.id}>
          <button type="button" className="row" id={guide.id} onClick={() => open(guide)}>
            <img className="tile" src={smallPhotoOf(guide.id)} alt="" loading="lazy" decoding="async" />
            <span className="main">
              <span className="name">{guide.common}</span>
              <i className="meta" lang="la">
                {guide.name}
              </i>
            </span>
            <ChevronRight className="chev" aria-hidden />
          </button>
        </li>
      ))}
    </ul>
  );
}
