import { BookOpen, ListChecks, Plus, Sprout, Sun } from 'lucide-react';
import { text } from '../text/en.ts';

const ICONS = { today: ListChecks, plants: Sprout, light: Sun, library: BookOpen };
export type Tab = keyof typeof ICONS;
const TABS = Object.keys(ICONS) as Tab[];

export function TabBar({ tab, go, add }: { tab: Tab; go: (tab: Tab) => void; add: () => void }) {
  return (
    <nav className="nav" aria-label={text.tabs.name}>
      <div className="pill">
        {TABS.map((name) => {
          const Icon = ICONS[name];
          return (
            <button key={name} type="button" className="tab" aria-current={name === tab ? 'page' : undefined} onClick={() => go(name)}>
              <Icon aria-hidden />
              {text.tabs[name]}
            </button>
          );
        })}
      </div>
      <button type="button" className="fab" aria-label={text.tabs.add} onClick={add}>
        <Plus aria-hidden />
      </button>
    </nav>
  );
}
