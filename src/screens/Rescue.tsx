import { Check as Tick, ChevronRight, HeartPulse } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { Day, Garden, Plant } from '../engine/plants.ts';
import { doing, endRescue, isMending, isStuck, lookAgain, noteFine, noteLook, reopenRescue, rescueOf, tickStep, unnoteFine, unnoteLook, type How, type Rescue } from '../engine/rescue.ts';
import type { Visited } from '../store/health.ts';
import { changeGarden } from '../store/garden.ts';
import { text } from '../text/en.ts';
import { Alert } from '../ui/Alert.tsx';
import { PlantPicture } from '../ui/PlantPicture.tsx';
import { useReady } from '../ui/useReady.ts';

const t = text.health;

/** "Needs help" or "Getting better", in a word and a colour. */
export function DoingMark({ plant }: { plant: Plant }) {
  const now = doing(plant);
  return now ? <span className={`verdict ${now === 'watch' ? 'good' : ''}`}>{t.doing[now]}</span> : null;
}

/** Better, the same or worse. */
function HowIsIt({ answer }: { answer: (how: How) => Promise<unknown> }) {
  const [ready, run] = useReady();
  return (
    <div className="three">
      {(['better', 'same', 'worse'] as const).map((how) => (
        <button key={how} type="button" className="btn quiet" aria-disabled={!ready} onClick={() => run(() => answer(how))}>
          {t.how[how]}
        </button>
      ))}
    </div>
  );
}

/** A plan you just ended, so it can be taken back. */
interface Ended {
  id: string;
  how: 'recovered' | 'stopped';
}

/** The open plan of a plant: what to do, when to look again, and how it ends. */
export function RescueCard({ plant, today, check, died, ended }: { plant: Plant; today: Day; check?: () => void; died?: () => void; ended?: (how: Ended) => void }) {
  const [failed, setFailed] = useState(false);
  const [asking, setAsking] = useState(false);
  const rescue = rescueOf(plant);
  if (!rescue) return null;
  const { cause, done = [], looks = [] } = rescue;
  const words = text.troubles.causes[cause];
  const next = lookAgain(rescue);
  const last = looks.at(-1);
  async function save(update: (garden: Garden) => Garden, then?: () => void) {
    setFailed(false);
    await changeGarden(update).then(
      () => {
        setAsking(false);
        then?.();
      },
      () => setFailed(true),
    );
  }
  const end = (how: Ended['how']) => save((now) => endRescue(now, plant.id, rescue.id, today, how), () => ended?.({ id: rescue.id, how }));
  return (
    <section className="card">
      <div className="split">
        <p className="big">{words.name}</p>
        <DoingMark plant={plant} />
      </div>
      <p className="meta">{words.more}</p>
      <ul className="todo">
        {Object.entries(words.steps).map(([step, what]) => (
          <li key={step}>
            <button type="button" role="checkbox" aria-checked={done.includes(step)} onClick={() => save((now) => tickStep(now, plant.id, rescue.id, step))}>
              <span className="box">
                <Tick aria-hidden />
              </span>
              {what}
            </button>
          </li>
        ))}
      </ul>
      {last && <p className="note">{t.lastLook(last.how, last.on, today)}</p>}
      {asking || next <= today ? (
        <>
          <p className="name first">{t.ask}</p>
          <HowIsIt key={looks.length} answer={(how) => save((now) => noteLook(now, plant.id, rescue.id, today, how))} />
        </>
      ) : (
        <>
          <p className="note">{t.next(next, today)}</p>
          <button type="button" className="btn quiet" onClick={() => setAsking(true)}>
            {t.lookNow}
          </button>
        </>
      )}
      {isStuck(rescue) && check && (
        <>
          <p className="note">{t.stuck}</p>
          <button type="button" className="btn quiet" data-opens="unwell" onClick={check}>
            {t.again}
          </button>
        </>
      )}
      {isMending(rescue) && <p className="note">{t.mending}</p>}
      {died && (
        <div className="pair">
          <button type="button" className={`btn ${isMending(rescue) ? 'primary' : 'quiet'}`} onClick={() => end('recovered')}>
            {t.recovered}
          </button>
          <button type="button" className="btn quiet" onClick={died}>
            {t.died}
          </button>
          <button type="button" className="btn bare" onClick={() => end('stopped')}>
            {t.stop}
          </button>
        </div>
      )}
      {failed && <Alert words={text.form.notSaved} />}
    </section>
  );
}

/** On a plant's page: its plan, or the way to one, and the plans that are over. */
export function Health({ plant, today, check, died }: { plant: Plant; today: Day; check: () => void; died: () => void }) {
  const over = (plant.rescues ?? []).filter((rescue): rescue is Required<Pick<Rescue, 'end'>> & Rescue => !!rescue.end).toReversed();
  const home = plant.status === 'home';
  const [ended, setEnded] = useState<Ended>();
  const [failed, setFailed] = useState(false);
  const noted = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    noted.current?.focus({ preventScroll: true }); // the button you tapped is gone
    noted.current?.scrollIntoView({ block: 'nearest' });
  }, [ended]);
  async function undo() {
    setFailed(false);
    await changeGarden((now) => reopenRescue(now, plant.id, ended!.id)).then(
      () => setEnded(undefined),
      () => setFailed(true),
    );
  }
  if (!home && !over.length) return null;
  return (
    <>
      <h2 className="label">{t.title}</h2>
      <div role="status">
        {ended && !rescueOf(plant) && (
          <p className="noted" tabIndex={-1} ref={noted}>
            <Tick aria-hidden />
            <span className="main">{t.ended[ended.how]}</span>
            <button type="button" className="btn save" onClick={undo}>
              {text.check.undo}
            </button>
          </p>
        )}
      </div>
      {failed && <Alert words={text.form.notSaved} />}
      {home &&
        (rescueOf(plant) ? (
          <RescueCard plant={plant} today={today} check={check} died={died} ended={setEnded} />
        ) : (
          <section className="card rows">
            <button type="button" className="row" data-opens="unwell" onClick={check}>
              <span className="tile">
                <HeartPulse aria-hidden />
              </span>
              <span className="main">
                <span className="name">{t.wrong}</span>
                <span className="meta">{t.wrongMore}</span>
              </span>
              <ChevronRight className="chev" aria-hidden />
            </button>
          </section>
        ))}
      {over.length > 0 && (
        <ul className="card rows slim">
          {over.map(({ id, cause, on, end }) => (
            <li key={id} className="row">
              <span className="main">
                <span className="name">{text.troubles.causes[cause].name}</span>
                <span className="meta">{t.over(end.how, on, end.on)}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/** What you just answered, with the way back. */
export interface Noted {
  name: string;
  words: string;
  undo: (garden: Garden) => Garden;
}

interface VisitsProps {
  visits: Visited[];
  today: Day;
  /** Today shows one answer at a time, so it keeps it. */
  last?: Noted;
  setLast: (noted?: Noted) => void;
  open: (id: string) => void;
  unwell: (id: string) => void;
}

/** On Today: how the new plants and those with a plan are doing. */
export function Visits({ visits, today, last, setLast, open, unwell }: VisitsProps) {
  const [failed, setFailed] = useState(false);
  const section = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // The button you tapped is gone, so the next plant has the focus, or what was noted.
    if (last) (section.current!.querySelector<HTMLElement>('[data-visit]') ?? section.current!.querySelector<HTMLElement>('[data-noted]'))?.focus({ preventScroll: true });
  }, [last]);

  async function save(update: (garden: Garden) => Garden, noted?: Noted) {
    setFailed(false);
    await changeGarden(update).then(
      () => setLast(noted),
      () => setFailed(true),
    );
  }
  if (!visits.length && !last) return null;
  return (
    <div ref={section}>
      <h2 className="label">{t.visits}</h2>
      <div role="status">
        {last && (
          <p className="noted" key={last.name} tabIndex={-1} data-noted>
            <Tick aria-hidden />
            <span className="main">
              <b>{last.name}:</b> {last.words}
            </span>
            <button type="button" className="btn save" onClick={() => save(last.undo)}>
              {text.check.undo}
            </button>
          </p>
        )}
      </div>
      {failed && <Alert words={text.form.notSaved} />}
      {visits.length > 0 && (
        <ul className={`card rows${last ? ' first' : ''}`}>
          {visits.map(({ plant, visit }) => {
            const { id, name } = plant;
            return (
              <li key={id}>
                <button type="button" className="row" data-opens={id} data-visit onClick={() => open(id)}>
                  <PlantPicture plant={plant} />
                  <span className="main">
                    <span className="name">{name}</span>
                    <span className="meta">{'rescue' in visit ? text.troubles.causes[visit.rescue.cause].name : t.stage(visit.settling, today)}</span>
                  </span>
                  <ChevronRight className="chev" aria-hidden />
                </button>
                {'rescue' in visit ? (
                  <div className="ask">
                    <p>{t.ask}</p>
                    <HowIsIt
                      answer={(how) =>
                        save((now) => noteLook(now, id, visit.rescue.id, today, how), { name, words: t.noted[how], undo: (now) => unnoteLook(now, id, visit.rescue.id, today) })
                      }
                    />
                  </div>
                ) : (
                  <Settles
                    tip={t.tips[visit.settling.stage]}
                    fine={() => save((now) => noteFine(now, id, today), { name, words: t.fineNoted, undo: (now) => unnoteFine(now, id, today) })}
                    wrong={() => unwell(id)}
                  />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function Settles({ tip, fine, wrong }: { tip: string; fine: () => Promise<unknown>; wrong: () => void }) {
  const [ready, run] = useReady();
  return (
    <div className="ask">
      <p>{tip}</p>
      <div className="pair">
        <button type="button" className="btn primary" aria-disabled={!ready} onClick={() => run(fine)}>
          {t.fine}
        </button>
        <button type="button" className="btn quiet" onClick={wrong}>
          {t.wrong}
        </button>
      </div>
    </div>
  );
}
