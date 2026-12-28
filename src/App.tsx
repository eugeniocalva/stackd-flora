import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import type { Plant } from './engine/plants.ts';
import { Library, LIBRARY_START } from './screens/Library.tsx';
import { Light } from './screens/Light.tsx';
import type { Opened } from './screens/Opened.tsx';
import { Plants, PLANTS_START } from './screens/Plants.tsx';
import { PlantSheet, type Start } from './screens/PlantSheet.tsx';
import { Today } from './screens/Today.tsx';
import { openedGarden, useGarden } from './store/garden.ts';
import { startReminders } from './store/reminder.ts';
import { startWeather, useWeather } from './store/weather.ts';
import { slide } from './ui/motion.ts';
import { TabBar, type Tab } from './ui/TabBar.tsx';
import type { Trail } from './ui/trail.ts';

export default function App() {
  const { garden } = useGarden();
  useWeather(); // new weather can change the day of every plant outside
  const [tab, setTab] = useState<Tab>('today');
  const [today, setToday] = useState<Trail<Opened>>([]);
  const [light, setLight] = useState<Trail<Opened>>([]);
  const [adding, setAdding] = useState<Start>();
  const [plants, setPlants] = useState(PLANTS_START);
  const [library, setLibrary] = useState(LIBRARY_START);

  useEffect(
    () =>
      startReminders(() => {
        setToday([]);
        setTab('today');
        window.scrollTo(0, 0);
      }),
    [],
  );

  useEffect(startWeather, []);

  function go(next: Tab) {
    if (next === tab && { today, light, plants: plants.trail, library: library.trail }[tab].length) {
      // As in other iPhone apps, tapping the open tab goes back to its first screen.
      return slide('back', () => {
        flushSync(() => {
          if (tab === 'today') setToday([]);
          if (tab === 'light') setLight([]);
          if (tab === 'library') setLibrary((view) => ({ ...view, trail: [] }));
          if (tab === 'plants') setPlants((view) => ({ ...view, trail: [] }));
        });
        window.scrollTo(0, 0);
      });
    }
    setTab(next);
    window.scrollTo(0, 0);
  }
  function add(start: Start) {
    if (garden) return setAdding(start);
    // The files are still being read, or they cannot be. Then the Plants tab says why.
    void openedGarden().then((state) => (state.garden ? setAdding(start) : go('plants')));
  }
  function added({ id, status }: Plant) {
    setAdding(undefined);
    setTab('plants');
    setPlants({ status, trail: [{ page: id, scroll: 0 }] });
    window.scrollTo(0, 0);
  }

  return (
    <>
      <main>
        {tab === 'today' && <Today trail={today} change={setToday} add={() => add({ status: 'home' })} />}
        {tab === 'plants' && <Plants view={plants} change={(part) => setPlants((view) => ({ ...view, ...part }))} add={(status) => add({ status })} />}
        {tab === 'light' && <Light trail={light} change={setLight} />}
        {tab === 'library' && <Library view={library} change={(part) => setLibrary((view) => ({ ...view, ...part }))} add={(kind, photo) => add({ kind, photo })} />}
      </main>
      <TabBar tab={tab} go={go} add={() => add({})} />
      {adding && garden && <PlantSheet garden={garden} start={adding} saved={added} close={() => setAdding(undefined)} />}
    </>
  );
}
