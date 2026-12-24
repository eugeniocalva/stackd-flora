import { ChevronDown } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { dayOf, type Garden, type Plant } from '../engine/plants.ts';
import { rescueOf, startRescue } from '../engine/rescue.ts';
import { isClear, SIGNS, suspects, type Cause, type Sign, type Soil, type Suspect } from '../engine/symptoms.ts';
import { changeGarden } from '../store/garden.ts';
import { knownOf } from '../store/health.ts';
import { text } from '../text/en.ts';
import { Alert } from '../ui/Alert.tsx';
import { Choice } from '../ui/Choice.tsx';
import { useKept } from '../ui/useKept.ts';
import { useToday } from '../ui/useToday.ts';
import { OutLink, Page } from './Page.tsx';
import { RescueCard } from './Rescue.tsx';

const t = text.health;
const words = text.troubles;
const SOILS = (['wet', 'moist', 'dry'] as const).map((soil) => [soil, words.soils[soil]] as const);

interface Answers {
  seen: Sign[];
  soil?: Soil;
  found?: Suspect[];
}

/** What you see, and what is most likely behind it. */
export function Unwell({ garden, plant, back: leave }: { garden: Garden; plant: Plant; back: () => void }) {
  const today = dayOf(useToday());
  const [answers = { seen: [] }, setAnswers] = useKept<Answers>(`signs ${plant.id}`);
  const { seen, soil, found } = answers;
  const [started, setStarted] = useState(false);
  const [failed, setFailed] = useState(false);
  const result = useRef<HTMLHeadingElement>(null);
  const before = useRef(found); // what was there already needs no focus
  const open = rescueOf(plant);
  useEffect(() => {
    if (!started && (!found || found === before.current)) return;
    result.current!.focus({ preventScroll: true });
    result.current!.scrollIntoView({ block: 'start' });
  }, [found, started]);

  /** Another answer makes the old result wrong. */
  function toggle(sign: Sign) {
    setAnswers({ soil, seen: seen.includes(sign) ? seen.filter((one) => one !== sign) : [...seen, sign] });
  }
  function back() {
    setAnswers(undefined);
    leave();
  }
  async function start(cause: Cause) {
    setFailed(false);
    await changeGarden((now) => startRescue(now, plant.id, cause, today)).then(
      () => {
        setStarted(true);
        setAnswers(undefined); // the next time begins anew
      },
      () => setFailed(true),
    );
  }

  if (started) {
    return (
      <Page title={plant.name} back={back}>
        <h2 className="label" ref={result} tabIndex={-1}>
          {t.plan}
        </h2>
        <RescueCard plant={plant} today={today} />
        <button type="button" className="btn primary first" onClick={back}>
          {t.done}
        </button>
      </Page>
    );
  }
  const clear = found && isClear(found, soil);
  return (
    <Page title={t.question(plant.name)} back={back}>
      <p className="sub">{t.choose}</p>
      {(Object.keys(SIGNS) as (keyof typeof SIGNS)[]).map((group) => (
        <div key={group} className="choice first" role="group" aria-labelledby={`signs-${group}`}>
          <p className="field" id={`signs-${group}`}>
            {t.groups[group]}
          </p>
          <div className="chips">
            {SIGNS[group].map((sign) => (
              <button key={sign} type="button" className="chip" aria-pressed={seen.includes(sign)} onClick={() => toggle(sign)}>
                {words.signs[sign]}
              </button>
            ))}
          </div>
        </div>
      ))}
      <div className="first">
        <Choice
          label={t.soil}
          options={SOILS}
          value={soil}
          change={(one) => setAnswers({ seen, soil: one })}
          optional
        />
      </div>
      <button type="button" className="btn primary first" disabled={!seen.length} onClick={() => setAnswers({ seen, soil, found: suspects(seen, soil, knownOf(plant, garden, today)) })}>
        {t.find}
      </button>

      {found && (
        <>
          <h2 className="label" ref={result} tabIndex={-1}>
            {!found.length ? t.nothing : clear ? t.likely : t.maybe}
          </h2>
          {!found.length && <p className="card">{t.nothingMore}</p>}
          {!clear && found.length > 0 && <p className="note">{soil ? t.unsure : t.feelSoil}</p>}
          {found.map((suspect, i) => (
            <SuspectCard key={suspect.cause} suspect={suspect} first={!!clear && i === 0} start={() => start(suspect.cause)} />
          ))}
          {!seen.some((sign) => (SIGNS.guests as readonly Sign[]).includes(sign)) && <p className="note">{t.lookUnder}</p>}
          {open && found.length > 0 && <p className="note">{t.replaces(words.causes[open.cause].name)}</p>}
          {failed && <Alert words={text.form.notSaved} />}
        </>
      )}
      <details className="card fold first">
        <summary>
          <span className="name">{text.care.sources}</span>
          <ChevronDown className="chev" aria-hidden />
        </summary>
        <ul className="links">
          {words.SOURCES.map(([who, what, url]) => (
            <OutLink key={url} href={url} name={who} more={what} />
          ))}
        </ul>
        <p className="note">{t.judgement}</p>
      </details>
    </Page>
  );
}

function SuspectCard({ suspect: { cause, signs, clues }, first, start }: { suspect: Suspect; first: boolean; start: () => void }) {
  const { name, more } = words.causes[cause];
  return (
    <section className="card">
      <p className={first ? 'big' : 'name'}>{name}</p>
      <p className="meta">{more}</p>
      <p className="note">{t.because(signs, clues)}</p>
      <button type="button" className={`btn ${first ? 'primary' : 'quiet'} first`} onClick={start}>
        {t.start}
      </button>
    </section>
  );
}
