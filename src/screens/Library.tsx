import { ChevronRight, Search, X } from 'lucide-react';
import { useRef } from 'react';
import { flushSync } from 'react-dom';
import { GUIDES } from '../library/guides.ts';
import { FILTERS, type Filter } from '../library/library.ts';
import { findGuides, findNames, NAME_COUNT, suggest, type Name } from '../library/search.ts';
import type { Guide } from '../library/types.ts';
import { text } from '../text/en.ts';
import { Credits } from './Credits.tsx';
import { GuideRows } from './GuideRows.tsx';
import { GuidePage, NamePage } from './PlantPage.tsx';

type Opened = Guide | Name | 'credits';

export interface LibraryView {
  query: string;
  filters: Filter[];
  /** How many of the names found are listed. */
  shown: number;
  /** The pages opened on top of the list, each with how far down the one below it was scrolled. */
  trail: { page: Opened; scroll: number }[];
}
const STEP = 40;
export const LIBRARY_START: LibraryView = { query: '', filters: [], shown: STEP, trail: [] };

/** The id of the button that opens a page. */
const idOf = (page: Opened) => (page === 'credits' ? page : 'genus' in page ? page.name.replaceAll(' ', '-') : page.id);

/** The app keeps the view, so a search is still there after a look at another tab. */
export function Library({ view, change }: { view: LibraryView; change: (part: Partial<LibraryView>) => void }) {
  const { trail } = view;

  function open(page: Opened) {
    flushSync(() => change({ trail: [...trail, { page, scroll: scrollY }] }));
    scrollTo(0, 0);
  }
  function back() {
    const { page, scroll } = trail.at(-1)!;
    flushSync(() => change({ trail: trail.slice(0, -1) }));
    scrollTo(0, scroll);
    document.getElementById(idOf(page))?.focus({ preventScroll: true });
  }

  const page = trail.at(-1)?.page;
  if (!page) return <List view={view} change={change} open={open} />;
  if (page === 'credits') return <Credits back={back} />;
  if ('genus' in page) return <NamePage key={page.name} plant={page} back={back} open={open} />;
  return <GuidePage key={page.id} guide={page} back={back} />;
}

interface ListProps {
  view: LibraryView;
  change: (part: Partial<LibraryView>) => void;
  open: (page: Opened) => void;
}

function List({ view: { query, filters, shown }, change, open }: ListProps) {
  const t = text.library;
  const input = useRef<HTMLInputElement>(null);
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
      <form
        className="search"
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          input.current!.blur(); // puts the keyboard away
        }}
      >
        <Search aria-hidden />
        <input
          ref={input}
          className="input"
          type="search"
          enterKeyHint="search"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          aria-label={t.search}
          placeholder={t.example}
          value={query}
          onChange={(event) => search(event.target.value)}
        />
        {query && (
          <button
            type="button"
            aria-label={t.clear}
            onClick={() => {
              search('');
              input.current!.focus();
            }}
          >
            <X aria-hidden />
          </button>
        )}
      </form>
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
          <ul className="card rows slim">
            {names.slice(0, shown).map((plant) => (
              <li key={plant.name}>
                <button type="button" className="row" id={idOf(plant)} onClick={() => open(plant)}>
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
            <button type="button" className="btn quiet" onClick={() => change({ shown: shown + STEP })}>
              {t.more}
            </button>
          )}
        </>
      )}
      {!guides.length && !names.length && <Nothing query={typed} filtered={filters.length > 0} search={search} />}
      <button type="button" className="btn bare" id="credits" onClick={() => open('credits')}>
        {t.credits}
      </button>
    </>
  );
}

function Nothing({ query, filtered, search }: { query: string; filtered: boolean; search: (words: string) => void }) {
  const t = text.library;
  const better = filtered ? undefined : suggest(query);
  return (
    <section className="card first">
      <h2 className="name">{filtered ? t.noFit : t.noMatch(query)}</h2>
      {better ? (
        <div className="chips">
          <span className="meant">{t.didYouMean}</span>
          <button type="button" className="chip" onClick={() => search(better)}>
            {better}
          </button>
        </div>
      ) : (
        <p className="meta">{filtered ? `${t.noFitMore} ${t.onlyGuides}` : t.noMatchMore}</p>
      )}
    </section>
  );
}
