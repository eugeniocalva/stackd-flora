import { useCallback, useState } from 'react';

const kept = new Map<string, { value: unknown; until: number }>();
const HOURS = 12;

/**
 * Like useState, but still there when the page comes back: after a look at a plant or at another tab.
 * Gone when the app closes, and after half a day, when it says nothing about now. Undefined clears it.
 */
export function useKept<T>(key: string): [value: T | undefined, set: (value: T | undefined) => void] {
  const [value, setValue] = useState(() => {
    const found = kept.get(key);
    return found && found.until > Date.now() ? (found.value as T) : undefined;
  });
  const set = useCallback(
    (next: T | undefined) => {
      if (next === undefined) kept.delete(key);
      else kept.set(key, { value: next, until: Date.now() + HOURS * 3_600_000 });
      setValue(next);
    },
    [key],
  );
  return [value, set];
}
