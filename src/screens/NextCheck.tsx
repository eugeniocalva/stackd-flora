import { ChevronRight, Droplet, Eye } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { changePlant, inOrder, type Check, type Day, type Garden, type Plant } from '../engine/plants.ts';
import { knownAs } from '../library/library.ts';
import { lookOf } from '../store/checks.ts';
import { changeGarden } from '../store/garden.ts';
import { text } from '../text/en.ts';
import { Alert } from '../ui/Alert.tsx';
import { Ask } from './Ask.tsx';
import { CheckSheet } from './CheckSheet.tsx';
import { Attribution } from './Weather.tsx';

const t = text.check;

/** When a plant needs a look, and why then. */
export function NextCheck({ garden, plant, today }: { garden: Garden; plant: Plant; today: Day }) {
  const [asking, setAsking] = useState(false);
  const [answers, setAnswers] = useState(0);
  const [failed, setFailed] = useState(false);
  const day = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (answers) day.current!.focus({ preventScroll: true }); // the button that had it is gone
  }, [answers]);

  const outdoors = garden.spots.find(({ id }) => id === plant.spot)?.outdoors;
  function warnAgain() {
    setFailed(false);
    changeGarden((now) => changePlant(now, plant.id, (one) => ({ ...one, coldOk: undefined }))).then(
      () => setAnswers(answers + 1),
      () => setFailed(true),
    );
  }

  const look = lookOf(plant, garden, today);
  const known = knownAs(plant);
  const kind = known && ('genus' in known ? known.genus : known.common);
  const note = t.note(look);
  return (
    <>
      <h2 className="label">{t.next}</h2>
      <section className="card">
        <div className="split">
          <p className="big" tabIndex={-1} ref={day}>
            {t.day(look.on, today)}
          </p>
          <p className="meta">{t.every(look.every)}</p>
        </div>
        {asking || look.on <= today ? (
          <Ask
            key={answers}
            look={look}
            today={today}
            answered={() => {
              setAsking(false);
              setAnswers(answers + 1);
            }}
          />
        ) : (
          <button type="button" className="btn quiet" onClick={() => setAsking(true)}>
            {t.now}
          </button>
        )}
        <ul className="why">
          {look.wait.steps.map(({ why, days }, i) => (
            <li key={why}>
              <span>{t.why(why, plant, kind, look.watered ?? today, look.light)}</span>
              <b>{i ? t.change(days) : t.days(days)}</b>
            </li>
          ))}
        </ul>
        {note && <p className="note">{note}</p>}
        {look.wait.steps.some(({ why }) => why === 'heat' || why === 'rain') && <Attribution changed />}
        {outdoors && plant.coldOk !== undefined && (
          <>
            <p className="note">{t.coldOk(plant.coldOk)}</p>
            <button type="button" className="btn bare" onClick={warnAgain}>
              {t.coldAgain}
            </button>
          </>
        )}
        {failed && <Alert words={text.form.notSaved} />}
      </section>
    </>
  );
}

const AT_FIRST = 5;

/** What you found and did, newest first. Each can be corrected. */
export function History({ plant, today }: { plant: Plant; today: Day }) {
  const [all, setAll] = useState(false);
  const [editing, setEditing] = useState<Check>();
  const checks = inOrder(plant.checks).toReversed();
  if (!checks.length) return null;
  return (
    <>
      <h2 className="label">{t.history}</h2>
      <ul className="card rows slim">
        {checks.slice(0, all ? undefined : AT_FIRST).map((check) => (
          <li key={check.id}>
            <button type="button" className="row" onClick={() => setEditing(check)}>
              {check.found === 'moist' ? <Eye className="chev" aria-hidden /> : <Droplet className="wet" aria-hidden />}
              <span className="main">
                <span className="name">{t.found[check.found]}</span>
                <span className="meta">{t.dated(check.on)}</span>
              </span>
              <ChevronRight className="chev" aria-hidden />
            </button>
          </li>
        ))}
      </ul>
      {!all && checks.length > AT_FIRST && (
        <button type="button" className="btn bare" onClick={() => setAll(true)}>
          {t.all(checks.length)}
        </button>
      )}
      {editing && <CheckSheet plant={plant} today={today} check={editing} close={() => setEditing(undefined)} />}
    </>
  );
}
