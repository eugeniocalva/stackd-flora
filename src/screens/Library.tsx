import type { Kind } from '../engine/plants.ts';
import { GUIDES } from '../library/guides.ts';
import { FILTERS, type Filter } from '../library/library.ts';
import { findGuides, findNames, NAME_COUNT, type Name } from '../library/search.ts';
import type { Guide } from '../library/types.ts';
import type { NewPhoto } from '../store/photos.ts';
import { text } from '../text/en.ts';
import { SearchField } from '../ui/SearchField.tsx';
import { walk, type Trail } from '../ui/trail.ts';
import { Credits } from './Credits.tsx';
import { Page } from './Page.tsx';
import { GuidePage, NamePage } from './PlantPage.tsx';
import { Recognised, RecogniseButton } from './Recognise.tsx';
import { GuideRows, idOf, NameRows, Nothing, STEP } from './Results.tsx';

/** With photos it is the page that recognises them. */
type Opened = Guide | Name | 'credits' | { photos: NewPhoto[] };

export interface LibraryView {
  query: string;
  filters: Filter[];
  /** How many of the names found are listed. */
  shown: number;
  trail: Trail<Opened>;
}
export const LIBRARY_START: LibraryView = { query: '', filters: [], shown: STEP, trail: [] };

interface Props {
  view: LibraryView;
  change: (part: Partial<LibraryView>) => void;
  /** Puts a plant among your own, with the photo you recognised it by. */
  add: (kind: Kind, photo?: NewPhoto) => void;
}

/** The app keeps the view, so a search is still there after a look at another tab. */
export function Library({ view, change, add }: Props) {
  const { open, back } = walk<Opened>(
    view.trail,
    (trail) => change({ trail }),
    (page) => (page === 'credits' ? page : 'photos' in page ? 'photo' : idOf(page)),
  );
  const page = view.trail.at(-1)?.page;
  if (!page) return <List view={view} change={change} add={add} open={open} />;
  if (page === 'credits') return <Credits back={back} />;
  if ('photos' in page) {
    const { photos } = page;
    const another = (photo: NewPhoto) => change({ trail: view.trail.with(-1, { ...view.trail.at(-1)!, page: { photos: [...photos, photo] } }) });
    return (
      <Page title={text.recognise.title} back={back}>
        <Recognised photos={photos} add={another} pick={open} none={back} />
      </Page>
    );
  }
  const [photo] = view.trail.flatMap(({ page }) => (typeof page === 'object' && 'photos' in page ? page.photos : []));
  const addIt = (kind: Kind) => add(kind, photo);
  if ('genus' in page) return <NamePage key={page.name} plant={page} back={back} open={open} add={addIt} />;
  return <GuidePage key={page.id} guide={page} back={back} add={addIt} />;
}

function List({ view: { query, filters, shown }, change, add, open }: Props & { open: (page: Opened) => void }) {
  const t = text.library;
  const guides = findGuides(query).filter((guide) => filters.every((filter) => FILTERS[filter](guide)));
  const names = filters.length ? [] : findNames(query);
  const search = (words: string) => change({ query: words, shown: STEP });
  const typed = query.trim();
  return (
    <>
      <h1>{t.title}</h1>
      <p className="sub" role="status">
        {typed || filters.length ? t.found(guides.length, names.length) : t.holds(NAME_COUNT, GUIDES.length)}
      </p>
      <RecogniseButton add={(photo) => open({ photos: [photo] })} />
      <SearchField query={query} search={search} />
      <div className="chips">
        {(Object.keys(FILTERS) as Filter[]).map((filter) => {
          const on = filters.includes(filter);
          return (
            <button
              key={filter}
              type="button"
              className="chip"
              aria-pressed={on}
              onClick={() => change({ filters: on ? filters.filter((other) => other !== filter) : [...filters, filter] })}
            >
              {t.filters[filter]}
            </button>
          );
        })}
      </div>

      {guides.length > 0 && (
        <>
          <h2 className="label">{t.guides}</h2>
          <GuideRows guides={guides} open={open} />
          {typed && filters.length > 0 && <p className="note">{t.onlyGuides}</p>}
        </>
      )}
      {names.length > 0 && (
        <>
          <h2 className="label">{t.names}</h2>
          <p className="note under">{t.namesMore}</p>
          <NameRows names={names} shown={shown} more={() => change({ shown: shown + STEP })} open={open} />
        </>
      )}
      {!guides.length && !names.length && filters.length > 0 && (
        <section className="card first">
          <h2 className="name">{t.noFit}</h2>
          <p className="meta">{`${t.noFitMore} ${t.onlyGuides}`}</p>
        </section>
      )}
      {!guides.length && !names.length && !filters.length && <Nothing query={typed} search={search} add={add} />}
      <button type="button" className="btn bare" data-opens="credits" onClick={() => open('credits')}>
        {t.credits}
      </button>
    </>
  );
}
