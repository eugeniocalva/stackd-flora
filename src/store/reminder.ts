// The daily reminder. The iPhone itself shows it, also when Flora is closed, so every
// change to your plants plans the coming weeks anew.
import { useSyncExternalStore } from 'react';
import type { PermissionState } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Preferences } from '@capacitor/preferences';
import { dayOf } from '../engine/plants.ts';
import { planReminders } from '../engine/reminders.ts';
import { text } from '../text/en.ts';
import { dueDays } from './checks.ts';
import { warningsFor } from './dangers.ts';
import { gardenNow, watchGarden } from './garden.ts';
import { watchWeather } from './weather.ts';

const KEY = 'reminder';

export interface ReminderSetting {
  /** Missing until you decide. */
  on?: boolean;
  /** Also warn of cold nights and heat, the evening before. */
  warn?: boolean;
  /** "09:00", on the phone's own clock. */
  at: string;
}
export interface ReminderState extends ReminderSetting {
  /** What the iPhone says. */
  allowed: PermissionState;
}

let state: ReminderState | undefined;
const watchers = new Set<() => void>();
function show(next: ReminderState) {
  state = next;
  for (const watcher of watchers) watcher();
}

/** A browser that cannot show any says so by failing. */
const allowed = (answer: Promise<{ display: PermissionState }>) => answer.then(({ display }) => display).catch((): PermissionState => 'denied');

async function plan() {
  const { garden } = gardenNow();
  if (!garden || !state) return; // plants that cannot be read keep the reminders they have
  const now = new Date();
  const granted = state.allowed === 'granted'; // never before: scheduling one would make the iPhone ask
  const daily =
    state.on && granted
      ? planReminders(dueDays(garden, now), state.at, now).map(({ on, at, plants }) => ({
          id: Number(on.replaceAll('-', '')),
          title: text.reminder.shown(plants.length),
          body: text.reminder.names(plants),
          schedule: { at },
        }))
      : [];
  const warnings =
    state.warn && granted
      ? warningsFor(garden, dayOf(now), now).map((danger) => ({
          id: Number(danger.on.replaceAll('-', '')) * 10 + (danger.kind === 'cold' ? 1 : 2),
          title: text.weather.shown(danger),
          body: text.weather.shownMore(danger),
          schedule: { at: danger.at },
        }))
      : [];
  const wanted = [...daily, ...warnings];
  const { notifications: there } = await LocalNotifications.getPending();
  const same = (a: (typeof there)[number], b: (typeof there)[number]) =>
    a.id === b.id && a.title === b.title && a.body === b.body && !!a.schedule?.at && Math.abs(+new Date(a.schedule.at) - +b.schedule!.at!) < 1000;
  const old = there.filter((one) => !wanted.some((two) => same(one, two)));
  const fresh = wanted.filter((one) => !there.some((two) => same(two, one)));
  if (old.length) await LocalNotifications.cancel({ notifications: old.map(({ id }) => ({ id })) });
  if (fresh.length) await LocalNotifications.schedule({ notifications: fresh });
}

/** One after another, so two changes at once cannot leave a mix of both. */
let last: Promise<unknown> = Promise.resolve();
const replan = () => (last = last.then(plan).catch((error: unknown) => console.warn('Reminders were not planned', error)));

async function read() {
  const { value } = await Preferences.get({ key: KEY });
  let setting: Partial<ReminderSetting> = {};
  try {
    setting = JSON.parse(value ?? '{}');
  } catch {} // damaged: you are asked again
  show({ at: '09:00', ...setting, allowed: await allowed(LocalNotifications.checkPermissions()) });
}

/** Turning it on asks the iPhone for permission, the first time. */
export async function setReminder(change: Partial<ReminderSetting>) {
  const { allowed: before, ...setting } = { ...state!, ...change };
  await Preferences.set({ key: KEY, value: JSON.stringify(setting) });
  show({ ...setting, allowed: (setting.on || setting.warn) && before !== 'granted' ? await allowed(LocalNotifications.requestPermissions()) : before });
  await replan();
}

/** Keeps the reminders in step with your plants while the app is open. `opened` runs when one is tapped. */
export function startReminders(opened: () => void) {
  async function back() {
    if (document.hidden) return;
    void LocalNotifications.removeAllDeliveredNotifications().catch(() => {}); // you are here now
    await read();
    await replan();
  }
  const leave = [watchGarden, watchWeather].map((watch) => watch(() => void replan()));
  document.addEventListener('visibilitychange', back);
  const tapped = LocalNotifications.addListener('localNotificationActionPerformed', opened);
  void tapped.then(back); // one after the other: in a browser, two first calls at once make two copies of the plugin
  return () => {
    for (const stop of leave) stop();
    document.removeEventListener('visibilitychange', back);
    void tapped.then((listener) => listener.remove());
  };
}

export const useReminder = () =>
  useSyncExternalStore(
    (watcher) => {
      watchers.add(watcher);
      return () => void watchers.delete(watcher);
    },
    () => state,
  );
