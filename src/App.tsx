import { useState } from 'react';
import { Library, LIBRARY_START } from './screens/Library.tsx';
import { Light } from './screens/Light.tsx';
import { Plants } from './screens/Plants.tsx';
import { Today } from './screens/Today.tsx';
import { text } from './text/en.ts';
import { Dialog } from './ui/Dialog.tsx';
import { TabBar, type Tab } from './ui/TabBar.tsx';

export default function App() {
  const [tab, setTab] = useState<Tab>('today');
  const [adding, setAdding] = useState(false);
  const [library, setLibrary] = useState(LIBRARY_START);
  function go(next: Tab) {
    // As in other iPhone apps, tapping the open tab goes back to its first screen.
    if (tab === 'library' && next === tab) setLibrary((view) => ({ ...view, trail: [] }));
    setTab(next);
    setAdding(false);
    window.scrollTo(0, 0);
  }
  return (
    <>
      <main>
        {tab === 'today' && <Today openLight={() => go('light')} />}
        {tab === 'plants' && <Plants />}
        {tab === 'light' && <Light />}
        {tab === 'library' && <Library view={library} change={(part) => setLibrary((view) => ({ ...view, ...part }))} />}
      </main>
      <TabBar tab={tab} go={go} add={() => setAdding(true)} />
      {adding && (
        <Dialog className="sheet" label={text.add.title} onClose={() => setAdding(false)}>
          <p className="big">{text.add.title}</p>
          <p className="sub">{text.add.more}</p>
          <button type="button" className="btn primary" onClick={() => go('light')}>
            {text.add.go}
          </button>
          <button type="button" className="btn quiet" onClick={() => setAdding(false)}>
            {text.close}
          </button>
        </Dialog>
      )}
    </>
  );
}
