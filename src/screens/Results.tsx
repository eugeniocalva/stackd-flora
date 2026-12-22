// What a search in the library finds: guides, names, or nothing.
import { ChevronRight } from 'lucide-react';
import type { Kind } from '../engine/plants.ts';
import { smallPhotoOf } from '../library/photos.ts';
import { suggest, type Name } from '../library/search.ts';
import type { Guide } from '../library/types.ts';
import { text } from '../text/en.ts';

/** What a row opens, so Back can find the row again. */
export const idOf = (page: Guide | Name) => ('genus' in page ? page.name : page.id);

export function GuideRows({ guides, open }: { guides: Guide[]; open: (guide: Guide) => void }) {
  return (
    <ul className="card rows">
      {guides.map((guide) => (
        <li key={guide.id}>
          <button type="button" className="row" data-opens={idOf(guide)} onClick={() => open(guide)}>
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

/** How many names are listed at once. */
export const STEP = 40;

/** Plants we only know by name. */
export function NameRows({ names, shown, more, open }: { names: Name[]; shown: number; more: () => void; open: (name: Name) => void }) {
  return (
    <>
      <ul className="card rows slim">
        {names.slice(0, shown).map((plant) => (
          <li key={plant.name}>
            <button type="button" className="row" data-opens={idOf(plant)} onClick={() => open(plant)}>
              <span className="main">
                <i className="name" lang="la">
                  {plant.name}
                </i>
                {plant.common && <span className="meta">{plant.common}</span>}
              </span>
              <ChevronRight className="chev" aria-hidden />
            </button>
          </li>
        ))}
      </ul>
      {names.length > shown && (
        <button type="button" className="btn quiet" onClick={more}>
          {text.library.more}
        </button>
      )}
    </>
  );
}

/** The search found no plant: perhaps a typing mistake, else it can be added by hand. */
export function Nothing({ query, search, add }: { query: string; search: (words: string) => void; add: (kind: Kind) => void }) {
  const t = text.library;
  const better = suggest(query);
  return (
    <section className="card first">
      <h2 className="name">{t.noMatch(query)}</h2>
      {better ? (
        <div className="chips">
          <span className="meant">{t.didYouMean}</span>
          <button type="button" className="chip" onClick={() => search(better)}>
            {better}
          </button>
        </div>
      ) : (
        <p className="meta">{t.noMatchMore}</p>
      )}
      <button type="button" className="btn quiet first" onClick={() => add({ name: query })}>
        {t.byHand}
      </button>
    </section>
  );
}
