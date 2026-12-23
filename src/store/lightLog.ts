// The experiment's readings. Kept by iOS itself (UserDefaults), because iOS may
// clear a web view's own storage.
import { useEffect, useState } from 'react';
import { Preferences } from '@capacitor/preferences';
import type { Entry } from '../engine/experiment.ts';

const KEY = 'light-log';

export const readLog = async (): Promise<Entry[]> => {
  const { value } = await Preferences.get({ key: KEY });
  return value ? JSON.parse(value) : [];
};
export const writeLog = (entries: Entry[]) => Preferences.set({ key: KEY, value: JSON.stringify(entries) });

/** `entries` is null until the saved readings are in, newest first after that. */
export function useLightLog() {
  const [entries, setEntries] = useState<Entry[] | null>(null);
  useEffect(() => {
    void readLog().then(setEntries);
  }, []);

  function keep(next: Entry[]) {
    setEntries(next);
    void writeLog(next);
  }
  return {
    entries,
    add: (entry: Entry) => keep([entry, ...(entries ?? [])]),
    remove: (at: string) => keep((entries ?? []).filter((entry) => entry.at !== at)),
  };
}
