// The place you chose and the last weather that arrived for it.
import { useSyncExternalStore } from 'react';
import { Preferences } from '@capacitor/preferences';
import { dayOf, daysBetween, type Day } from '../engine/plants.ts';
import { daysOf, type DayWeather } from '../engine/weather.ts';
import { faultOf, weatherFor, type Place, type Source, type WeatherFault } from '../native/weather.ts';

const KEY = 'weather';
const FRESH = 3 * 3_600_000;

interface Kept {
  place?: Place;
  /** Only until the next forecast replaces it: Apple does not allow keeping its weather. */
  got?: { at: string; days: DayWeather[]; source?: Source };
}
export interface WeatherState extends Kept {
  loading?: boolean;
  /** Why the last try brought nothing. An older forecast then stays. */
  fault?: WeatherFault;
}

/** Missing until the phone has read it. */
let state: WeatherState | undefined;
const watchers = new Set<() => void>();
function show(next: WeatherState) {
  state = next;
  for (const watcher of watchers) watcher();
}
export const weatherNow = () => state;
export function watchWeather(watcher: () => void) {
  watchers.add(watcher);
  return () => void watchers.delete(watcher);
}
export const useWeather = () => useSyncExternalStore(watchWeather, weatherNow);

const keep = ({ place, got }: Kept) => Preferences.set({ key: KEY, value: JSON.stringify({ place, got }) });

export async function refreshWeather(anyway = false) {
  const place = state?.place;
  if (!place || (state!.loading && !anyway)) return;
  const now = new Date();
  const age = state!.got ? now.getTime() - Date.parse(state!.got.at) : Infinity;
  if (!anyway && age >= 0 && age < FRESH) return;
  show({ ...state, fault: undefined, loading: true });
  const next = await weatherFor(place, now).then(
    ({ hours, source }) => ({ got: { at: now.toISOString(), days: daysOf(hours, now, place.longitude), source } }),
    (error: unknown) => ({ fault: faultOf(error) }),
  );
  if (state?.place !== place) return; // you chose another one meanwhile
  show({ ...state, ...next, loading: false });
  if ('got' in next) await keep(state).catch(() => {}); // it comes again next time
}

/** Another place, or none. Fails when the phone cannot save it. Its weather follows. */
export async function setPlace(place: Place | undefined) {
  await keep({ place });
  show({ place });
  void refreshWeather(true);
}

/** Reads what is kept, and asks for new weather whenever Flora comes to the front. */
export function startWeather() {
  const back = () => {
    if (!document.hidden) void refreshWeather();
  };
  document.addEventListener('visibilitychange', back);
  if (!state)
    void Preferences.get({ key: KEY })
      .then(({ value }) => JSON.parse(value ?? '{}') as Kept)
      .catch(() => ({}))
      .then((kept) => {
        show(kept);
        back();
      });
  return () => document.removeEventListener('visibilitychange', back);
}

/** The days we know something about. A forecast older than its last day says nothing any more. */
export const daysNow = (today: Day, weather = state): DayWeather[] => {
  const days = weather?.got?.days ?? [];
  return days.length && days.at(-1)!.on >= today ? days : [];
};
/** How many days old the forecast is. */
export const forecastAge = (today: Day, weather = state): number => (weather?.got ? daysBetween(dayOf(new Date(weather.got.at)), today) : 0);
