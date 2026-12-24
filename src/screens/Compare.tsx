import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Share } from '@capacitor/share';
import { Check, ChevronDown, Sun, X } from 'lucide-react';
import { factorOf, GOAL, judge, parseLux, toCsv, type Entry, type Judged } from '../engine/experiment.ts';
import { bandOf } from '../engine/light.ts';
import type { Spot } from '../engine/plants.ts';
import { useLightLog } from '../store/lightLog.ts';
import { text, type RawNumbers } from '../text/en.ts';
import { Confirm } from '../ui/Confirm.tsx';
import { BAND_ICONS, LightScale } from '../ui/LightScale.tsx';
import { useKept } from '../ui/useKept.ts';
import { HowTo, useMeasuring } from './Measuring.tsx';
import { Page } from './Page.tsx';

const t = text.light;

/** A finished measurement that still waits for the lux meter's number. */
type Pending = Omit<Entry, 'meter'>;

/** The FL-0 experiment: is the camera a good enough light meter? */
export function Compare({ spots, back }: { spots: Spot[]; back: () => void }) {
  const { entries, add, remove } = useLightLog();
  const [typed, setTyped] = useState<string | null>(null);
  const [pending, setPending] = useKept<Pending>('comparison');
  const [measuredBefore, setMeasuredBefore] = useState(false);
  const spot = typed ?? entries?.[0]?.spot ?? '';
  const { start, parts } = useMeasuring(({ sample, model, lux, spread, steady, at }) => {
    const { aperture, exposure, iso, offset, brightness, luma } = sample;
    setPending({ at, spot: spot.trim(), lux, spread, steady, model, aperture, exposure, iso, offset, brightness, luma });
    setMeasuredBefore(true);
  });
  const known = [...new Set([...(entries ?? []).map((entry) => entry.spot), ...spots.map(({ name }) => name)])];

  return (
    <Page title={t.title} back={back}>
      <p className="sub">{t.why}</p>
      {parts}
      {entries && (
        <>
          {pending ? (
            <Result
              pending={pending}
              others={entries}
              save={(meter) => {
                add({ ...pending, meter });
                setPending(undefined);
              }}
              discard={() => setPending(undefined)}
            />
          ) : (
            <>
              <SpotForm spot={spot} known={known.filter((name) => name !== spot)} setSpot={setTyped} start={start} ready={measuredBefore} />
              <HowTo steps={t.steps} open={entries.length === 0} />
            </>
          )}
          {entries.length > 0 && <Log entries={entries} remove={remove} />}
        </>
      )}
    </Page>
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
  const [asking, setAsking] = useState(false);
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
      <button type="button" className="btn danger" onClick={() => setAsking(true)}>
        {t.remove}
      </button>
      {asking && <Confirm words={text.measure.removeAsk(entry.at)} act={remove} close={() => setAsking(false)} />}
    </details>
  );
}
