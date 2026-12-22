import { Check as Tick, ChevronDown, ChevronRight, Sun } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { GOAL, judge } from '../engine/experiment.ts';
import { addDays, dayOf, withoutCheck, type Check, type Day, type Garden } from '../engine/plants.ts';
import { dueOn, lookOf, looksOf, type Look } from '../store/checks.ts';
import { changeGarden, useGarden } from '../store/garden.ts';
import { useLightLog } from '../store/lightLog.ts';
import { text } from '../text/en.ts';
import { Alert } from '../ui/Alert.tsx';
import { Empty, SnakePlant } from '../ui/Empty.tsx';
import { PlantPicture } from '../ui/PlantPicture.tsx';
import type { Trail } from '../ui/trail.ts';
import { useToday } from '../ui/useToday.ts';
import { Ask } from './Ask.tsx';
import { CannotOpen, openedPage, walkPlants, type Opened } from './Opened.tsx';
import { Reminder } from './Reminder.tsx';

const t = text.today;

interface Props {
  trail: Trail<Opened>;
  change: (trail: Trail<Opened>) => void;
  add: () => void;
  openLight: () => void;
}

export function Today({ trail, change, add, openLight }: Props) {
  const { garden, fault } = useGarden();
  const now = useToday();
  const steps = walkPlants(trail, change);
  if (!garden && !fault) return null;
  return (
    (garden && openedPage(garden, trail, steps)) || (
      <>
        <p className="eyebrow">{t.date(now)}</p>
        {garden ? <Checks garden={garden} today={dayOf(now)} open={steps.open} add={add} /> : <h1>{text.tabs.today}</h1>}
        {fault && <CannotOpen fault={fault} />}
        <LightTest open={openLight} />
      </>
    )
  );
}

/** The plants to look at now, what you did today, and what comes next. */
function Checks({ garden, today, open, add }: { garden: Garden; today: Day; open: (id: string) => void; add: () => void }) {
  const [chosen, setChosen] = useState<string>();
  const [last, setLast] = useState<{ id: string; check: Check }>();
  const [failed, setFailed] = useState(false);
  const page = useRef<HTMLDivElement>(null);
  const looks = looksOf(garden, today);
  const due = dueOn(looks, today);
  const asked = due.find(({ plant }) => plant.id === chosen) ?? due[0];
  const checkedToday = ({ plant }: Look) => plant.checks?.findLast(({ on }) => on === today);
  const done = looks.filter((look) => look.on > today && checkedToday(look));
  const later = looks.filter((look) => look.on > today && !checkedToday(look)).sort((a, b) => a.on.localeCompare(b.on));
  const week = later.filter(({ on }) => on <= addDays(today, 7));
  const soon = week.length ? week : later.slice(0, 1);
  const noted = garden.plants.find(({ id, checks }) => id === last?.id && checks?.some(({ id: check }) => check === last.check.id));

  useEffect(() => {
    // The button you tapped is gone, so the next plant has the focus, or the title when there is none.
    const find = (part: string) => page.current!.querySelector<HTMLElement>(part);
    if (last) (find('[data-next]') ?? find('h1')!).focus({ preventScroll: true });
  }, [last]);

  function answered(look: Look, check: Check) {
    setChosen(due[due.indexOf(look) + 1]?.plant.id);
    setFailed(false);
    setLast({ id: look.plant.id, check });
  }
  async function undo() {
    setFailed(false);
    await changeGarden((now) => withoutCheck(now, last!.id, last!.check.id)).then(
      () => setChosen(last!.id),
      () => setFailed(true),
    );
  }
  const spotOf = ({ plant }: Look) => garden.spots.find(({ id }) => id === plant.spot);

  if (!looks.length) {
    return (
      <>
        <h1>{t.welcome}</h1>
        <div className="first">
          <Empty drawing={<SnakePlant />} title={t.empty} more={t.emptyMore}>
            <button type="button" className="btn primary first" onClick={add}>
              {t.add}
            </button>
          </Empty>
        </div>
      </>
    );
  }
  return (
    <div ref={page}>
      <h1 tabIndex={-1}>{t.title(due.length, done.length)}</h1>
      <div role="status">
        {noted && (
          <p className="noted">
            <Tick aria-hidden />
            <span className="main">
              <b>{noted.name}:</b> {text.check.noted(last!.check.found, lookOf(noted, garden, today).on, today)}
            </span>
            <button type="button" className="btn save" onClick={undo}>
              {text.check.undo}
            </button>
          </p>
        )}
      </div>
      {failed && <Alert words={text.form.notSaved} />}

      {asked && (
        <>
          <h2 className="label">{t.soil}</h2>
          <ul className="card rows">
            {due.map((look) => {
              const { plant, watered } = look;
              const here = look === asked;
              const Icon = here ? ChevronRight : ChevronDown;
              return (
                <li key={plant.id}>
                  <button
                    type="button"
                    className="row"
                    data-opens={here ? plant.id : undefined}
                    data-next={here || undefined}
                    aria-expanded={here ? undefined : false}
                    onClick={() => (here ? open(plant.id) : setChosen(plant.id))}
                  >
                    <PlantPicture plant={plant} />
                    <span className="main">
                      <span className="name">{plant.name}</span>
                      <span className="meta">{text.check.since(spotOf(look), watered, today)}</span>
                    </span>
                    <Icon className="chev" aria-hidden />
                  </button>
                  {here && <Ask look={look} today={today} answered={(check) => answered(look, check)} />}
                </li>
              );
            })}
          </ul>
        </>
      )}
      <Rows title={t.done} looks={done} open={open} more={(look) => text.check.noted(checkedToday(look)!.found, look.on, today)} />
      <Rows title={t.soon} looks={soon} open={open} more={(look) => text.check.dayAndSpot(look.on, today, spotOf(look))} />
      <Reminder garden={garden} />
    </div>
  );
}

function Rows({ title, looks, open, more }: { title: string; looks: Look[]; open: (id: string) => void; more: (look: Look) => string }) {
  if (!looks.length) return null;
  return (
    <>
      <h2 className="label">{title}</h2>
      <ul className="card rows">
        {looks.map((look) => (
          <li key={look.plant.id}>
            <button type="button" className="row" data-opens={look.plant.id} onClick={() => open(look.plant.id)}>
              <PlantPicture plant={look.plant} />
              <span className="main">
                <span className="name">{look.plant.name}</span>
                <span className="meta">{more(look)}</span>
              </span>
              <ChevronRight className="chev" aria-hidden />
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

/** The FL-0 experiment, until its readings have given a verdict. */
function LightTest({ open }: { open: () => void }) {
  const { entries } = useLightLog();
  if (!entries) return null;
  const { spots, verdict } = judge(entries);
  if (verdict !== 'collecting') return null;
  return (
    <>
      <h2 className="label">{t.testing}</h2>
      <section className="card rows">
        <button type="button" className="row" onClick={open}>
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
    </>
  );
}
