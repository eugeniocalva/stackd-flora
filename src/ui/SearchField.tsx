import { Search, X } from 'lucide-react';
import { useRef } from 'react';
import { text } from '../text/en.ts';

/** Searches while you type. `focus` opens a sheet with the keyboard ready. */
export function SearchField({ query, search, focus }: { query: string; search: (words: string) => void; focus?: boolean }) {
  const t = text.library;
  const input = useRef<HTMLInputElement>(null);
  return (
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
        maxLength={80}
        data-focus={focus}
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
  );
}
