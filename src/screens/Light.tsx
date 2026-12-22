import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Haptics, NotificationType } from '@capacitor/haptics';
import { Share } from '@capacitor/share';
import { Check, ChevronDown, CircleAlert, Cloud, CloudSun, Moon, Sun, SunMedium, X } from 'lucide-react';
import { factorOf, GOAL, judge, parseLux, toCsv, type Entry, type Judged } from '../engine/experiment.ts';
import { bandOf, type Band } from '../engine/light.ts';
import { isSimulated, LightError, measure, type LightFault, type Step } from '../native/light.ts';
import { SCENES, simulation, type Scene } from '../native/lightSimulator.ts';
import { useLightLog } from '../store/lightLog.ts';
import { text, type RawNumbers } from '../text/en.ts';
import { Dialog } from '../ui/Dialog.tsx';
import { LightScale } from '../ui/LightScale.tsx';

const t = text.light;
const BAND_ICONS: Record<Band, typeof Sun> = { dark: Moon, low: Cloud, medium: CloudSun, bright: SunMedium, direct: Sun };

/** A finished measurement that still waits for the lux meter's number. */
type Pending = Omit<Entry, 'meter'>;

export function Light() {
  const { entries, add, remove } = useLightLog();
  const [typed, setTyped] = useState<string | null>(null);
  const [step, setStep] = useState<Step | 'starting' | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [fault, setFault] = useState<LightFault | null>(null);
  const [measuredBefore, setMeasuredBefore] = useState(false);
  const cancel = useRef(new AbortController());

  // Leaving the app stops the camera, so the measurement ends there too.
  useEffect(() => {
    const left = () => document.hidden && cancel.current.abort();
    document.addEventListener('visibilitychange', left);
    return () => document.removeEventListener('visibilitychange', left);
  }, []);

  if (!entries) return null;
  const spot = typed ?? entries[0]?.spot ?? '';

  async function start() {
    const { signal } = (cancel.current = new AbortController());
    setFault(null);
    setStep('starting');
    try {
      const { sample, model, lux, spread, steady } = await measure(setStep, signal);
      const { aperture, exposure, iso, offset, brightness, luma } = sample;
      const at = new Date().toISOString();
      setPending({ at, spot: spot.trim(), lux, spread, steady, model, aperture, exposure, iso, offset, brightness, luma });
      setMeasuredBefore(true);
      Haptics.notification({ type: NotificationType.Success }).catch(() => {}); // not every browser can buzz
    } catch (error) {
      if (!signal.aborted) setFault(error instanceof LightError ? error.fault : 'noCamera');
    } finally {
      setStep(null);
    }
  }

  return (
    <>
      <p className="eyebrow">{t.eyebrow}</p>
      <h1>{t.title}</h1>
      <p className="sub">{t.why}</p>

      {fault && (
        <section className="card alert first" role="alert">
          <p className="head">
            <CircleAlert aria-hidden />
            {t.faults[fault][0]}
          </p>
          <p>{t.faults[fault][1]}</p>
        </section>
      )}

      {pending ? (
        <Result
          pending={pending}
          others={entries}
          save={(meter) => {
            add({ ...pending, meter });
            setPending(null);
          }}
          discard={() => setPending(null)}
        />
      ) : (
        <>
          <SpotForm
            spot={spot}
            known={[...new Set(entries.map((entry) => entry.spot))].filter((name) => name !== spot)}
            setSpot={setTyped}
            start={start}
            ready={measuredBefore}
          />
          <details className="card fold" open={entries.length === 0}>
            <summary>
              <span className="name">{t.how}</span>
              <ChevronDown className="chev" aria-hidden />
            </summary>
            <ol className="steps">
              {t.steps.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ol>
          </details>
          {isSimulated && <SimulatorPanel />}
        </>
      )}
      {entries.length > 0 && <Log entries={entries} remove={remove} />}
      {step && <Measuring step={step} cancel={() => cancel.current.abort()} />}
    </>
  );
}

interface SpotFormProps {
  spot: string;
  known: string[];
  setSpot: (spot: string) => void;
  start: () => void;
  /** Puts the focus on the button, for the next reading after one is saved. */
  ready: boolean;
}

function SpotForm({ spot, known, setSpot, start, ready }: SpotFormProps) {
  const [missing, setMissing] = useState(false);
  function submit(event: FormEvent) {
    event.preventDefault();
    setMissing(!spot.trim());
    if (spot.trim()) start();
  }
  return (
    <form className="card first" onSubmit={submit}>
      <label className="field">
        {t.spot}
        <input
          className="input"
          value={spot}
          onChange={(event) => setSpot(event.target.value)}
          maxLength={60}
          autoComplete="off"
          enterKeyHint="go"
          aria-invalid={missing}
          aria-describedby="spot-help"
        />
      </label>
      <p id="spot-help" className={missing ? 'wrong' : 'note'} role={missing ? 'alert' : undefined}>
        {missing ? t.spotMissing : t.spotHelp}
      </p>
      {known.length > 0 && (
        <div className="chips">
          {known.map((name) => (
            <button key={name} type="button" className="chip" onClick={() => setSpot(name)}>
              {name}
            </button>
          ))}
        </div>
      )}
      <button className="btn primary" autoFocus={ready}>
        <Sun aria-hidden />
        {t.measure}
      </button>
    </form>
  );
}

function Measuring({ step, cancel }: { step: Step | 'starting'; cancel: () => void }) {
  const name = step === 'starting' ? step : step.name;
  const words = { starting: t.starting, countdown: t.stepBack, settling: t.settling, reading: t.reading };
  return (
    <Dialog className="darkroom" label={t.measuring} onClose={cancel}>
      <p className="huge">{step !== 'starting' && step.name === 'countdown' && step.left}</p>
      <p className="big" role="status">
        {words[name]}
      </p>
      <button type="button" className="btn" onClick={cancel}>
        {t.cancel}
      </button>
    </Dialog>
  );
}

interface ResultProps {
  pending: Pending;
  others: Entry[];
  save: (meter: number) => void;
  discard: () => void;
}

function Result({ pending, others, save, discard }: ResultProps) {
  const [meter, setMeter] = useState('');
  const [missing, setMissing] = useState(false);
  const card = useRef<HTMLFormElement>(null);
  useEffect(() => card.current?.focus(), []);

  const lux = pending.lux * factorOf(others);
  function submit(event: FormEvent) {
    event.preventDefault();
    const value = parseLux(meter);
    setMissing(value === null);
    if (value !== null) save(value);
  }
  return (
    <form className="card first" ref={card} tabIndex={-1} onSubmit={submit}>
      <p className="huge">{t.estimate(lux)}</p>
      <p className="name">{t.bandLong[bandOf(lux)]}</p>
      <LightScale lux={lux} />
      <p className="note">
        {others.length ? t.adjusted(pending.spot, others.length) : t.notAdjusted(pending.spot)}
        {!pending.steady && ` ${t.unsteady}`}
      </p>

      <label className="field first" htmlFor="meter">
        {t.meter}
      </label>
      <div className="beside">
        <span className="unit">
          <input
            id="meter"
            className="input"
            value={meter}
            onChange={(event) => setMeter(event.target.value)}
            inputMode="decimal"
            autoComplete="off"
            aria-invalid={missing}
            aria-describedby={missing ? 'meter-missing' : undefined}
          />
          <span aria-hidden>{t.meterUnit}</span>
        </span>
        <button className="btn primary">{t.save}</button>
      </div>
      {missing && (
        <p id="meter-missing" className="wrong" role="alert">
          {t.meterMissing}
        </p>
      )}
      <details>
        <summary>
          <span className="meta">{t.raw}</span>
          <ChevronDown className="chev" aria-hidden />
        </summary>
        <RawList raw={pending} />
      </details>
      <button type="button" className="btn bare" onClick={discard}>
        {t.discard}
      </button>
    </form>
  );
}

function RawList({ raw }: { raw: RawNumbers }) {
  return (
    <dl className="raw">
      {t.rawRows(raw).map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Log({ entries, remove }: { entries: Entry[]; remove: (at: string) => void }) {
  const [copied, setCopied] = useState(false);
  const { judged, good, spots, perBand, verdict } = judge(entries);

  async function share() {
    const csv = toCsv(entries.toReversed());
    if ((await Share.canShare()).value) {
      await Share.share({ title: t.shareTitle, text: csv }).catch(() => {}); // closing the share sheet lands here
    } else {
      await navigator.clipboard.writeText(csv);
      setCopied(true);
    }
  }

  return (
    <>
      <h2 className="label">{t.soFar}</h2>
      {verdict !== 'collecting' && (
        <section className={`card verdict-card ${verdict}`}>
          <p className="head">
            {verdict === 'go' ? <Check aria-hidden /> : <X aria-hidden />}
            {t[verdict]}
          </p>
          <p>{verdict === 'go' ? t.goMore : t.fallBackMore}</p>
        </section>
      )}
      <section className="card">
        <div className="split">
          <span className="big">{t.count(entries.length, GOAL.readings)}</span>
          <span className="meta">{t.spots(spots, GOAL.spots)}</span>
        </div>
        <LightScale counts={perBand} />
        <p className="note">{entries.length > 1 ? t.score(good, entries.length) : t.fillBands}</p>
        <button type="button" className="btn quiet first" onClick={share}>
          {t.share}
        </button>
        {copied && (
          <p className="note" role="status">
            {t.copied}
          </p>
        )}
      </section>

      <h2 className="label">{t.readings}</h2>
      <section className="card rows">
        {judged.map((one) => (
          <LogRow key={one.entry.at} one={one} scored={entries.length > 1} remove={() => remove(one.entry.at)} />
        ))}
      </section>
    </>
  );
}

function LogRow({ one: { entry, phone, error, good }, scored, remove }: { one: Judged; scored: boolean; remove: () => void }) {
  const Icon = BAND_ICONS[bandOf(entry.meter)];
  const Mark = good ? Check : X;
  return (
    <details>
      <summary className="row">
        <span className="tile sun">
          <Icon aria-hidden />
        </span>
        <span className="main">
          <span className="name">{entry.spot}</span>
          <span className="meta">{t.meterValue(entry.meter)}</span>
          <span className="meta">{t.phoneValue(phone)}</span>
        </span>
        {scored && (
          <span className={good ? 'verdict good' : 'verdict'}>
            <Mark aria-label={good ? t.good : t.bad} />
            {t.error(error)}
          </span>
        )}
        <ChevronDown className="chev" aria-hidden />
      </summary>
      <p className="meta">{t.taken(entry.at)}</p>
      <RawList raw={entry} />
      <button type="button" className="btn danger" onClick={remove}>
        {t.remove}
      </button>
    </details>
  );
}

/** Only in a browser: chooses what the pretend camera sees. */
function SimulatorPanel() {
  const s = text.simulator;
  const [choice, setChoice] = useState<string>(simulation.fault === 'none' ? simulation.scene : simulation.fault);
  function choose(value: string) {
    const isScene = value in SCENES;
    if (isScene) simulation.scene = value as Scene;
    simulation.fault = isScene ? 'none' : (value as LightFault);
    setChoice(value);
  }
  return (
    <section className="card simulator">
      <p className="name">{s.title}</p>
      <p className="meta">{s.more}</p>
      <label className="field first">
        {s.place}
        <select className="input" value={choice} onChange={(event) => choose(event.target.value)}>
          {Object.entries(s.scenes).map(([scene, name]) => (
            <option key={scene} value={scene}>
              {name}
            </option>
          ))}
          <optgroup label={s.problems}>
            {Object.entries(s.faults).map(([fault, name]) => (
              <option key={fault} value={fault}>
                {name}
              </option>
            ))}
          </optgroup>
        </select>
      </label>
      {choice in SCENES && <p className="note">{s.meter(SCENES[choice as Scene])}</p>}
    </section>
  );
}
