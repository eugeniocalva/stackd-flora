// The experiment's readings. Kept by iOS itself (UserDefaults), because iOS may
// clear a web view's own storage.
import { useEffect, useState } from 'react';
import { Preferences } from '@capacitor/preferences';
import type { Entry } from '../engine/experiment.ts';

const KEY = 'light-log';

/** `entries` is null until the saved readings are in, newest first after that. */
export function useLightLog() {
  const [entries, setEntries] = useState<Entry[] | null>(null);
  useEffect(() => {
    void Preferences.get({ key: KEY }).then(({ value }) => setEntries(value ? JSON.parse(value) : []));
  }, []);

  function keep(next: Entry[]) {
    setEntries(next);
    void Preferences.set({ key: KEY, value: JSON.stringify(next) });
  }
  return {
    entries,
    add: (entry: Entry) => keep([entry, ...(entries ?? [])]),
    remove: (at: string) => keep((entries ?? []).filter((entry) => entry.at !== at)),
  };
}
