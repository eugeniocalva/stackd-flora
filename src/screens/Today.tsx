import { ChevronRight, Sun } from 'lucide-react';
import { GOAL, judge } from '../engine/experiment.ts';
import { useLightLog } from '../store/lightLog.ts';
import { text } from '../text/en.ts';
import { Empty, SnakePlant } from '../ui/Empty.tsx';
import { useToday } from '../ui/useToday.ts';

export function Today({ openLight }: { openLight: () => void }) {
  const { entries } = useLightLog();
  const now = useToday();
  if (!entries) return null;
  const t = text.today;
  const { spots, verdict } = judge(entries);
  return (
    <>
      <p className="eyebrow">{t.date(now)}</p>
      <h1>{verdict === 'collecting' ? t.title.collecting : t.title.done}</h1>
      <section className="card rows first">
        <button type="button" className="row" onClick={openLight}>
          <span className="tile sun">
            <Sun aria-hidden />
          </span>
          <span className="main">
            <span className="name">{t.test}</span>
            <span className="meta">
              {text.light.count(entries.length, GOAL.readings)}, {text.light.spots(spots, GOAL.spots)}
            </span>
          </span>
          <ChevronRight className="chev" aria-hidden />
        </button>
      </section>

      <h2 className="label">{t.soil}</h2>
      <Empty drawing={<SnakePlant />} title={t.empty} more={t.emptyMore} phase="FL-3" />
    </>
  );
}
