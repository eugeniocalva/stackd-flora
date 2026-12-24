import { Check, ChevronRight, Minus, Pencil, Snowflake, Sun, Trash2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { factorOf, judge } from '../engine/experiment.ts';
import { bandOf, type Band, type Fit } from '../engine/light.ts';
import { dayOf, newId, spotCalled, withoutReading, withReading, withSpot, type Garden, type Measured, type Spot } from '../engine/plants.ts';
import { sunAt } from '../engine/season.ts';
import type { Guide } from '../library/types.ts';
import { coldestNight } from '../store/dangers.ts';
import { changeGarden } from '../store/garden.ts';
import { dayMeasured, ideas, latitudeHere, lightIn, livingIn, newest, wouldLive, type Fitting } from '../store/light.ts';
import { useLightLog } from '../store/lightLog.ts';
import { text } from '../text/en.ts';
import { Alert } from '../ui/Alert.tsx';
import { Choice } from '../ui/Choice.tsx';
import { Confirm } from '../ui/Confirm.tsx';
import { LightScale } from '../ui/LightScale.tsx';
import { PlantPicture } from '../ui/PlantPicture.tsx';
import { useKept } from '../ui/useKept.ts';
import { useToday } from '../ui/useToday.ts';
import { Attribution } from './Weather.tsx';
import { HowTo, useMeasuring, type Taken } from './Measuring.tsx';
import { Page } from './Page.tsx';
import { GuideRows } from './Results.tsx';
import { NO_SPOT, SpotFields, SpotSheet, type SpotDraft } from './SpotSheet.tsx';

const t = text.measure;

interface Props {
  garden: Garden;
  spot: Spot;
  back: () => void;
  open: (page: string | Guide) => void;
}

/** One place: its light, who lives there and who would. */
export function SpotPage({ garden, spot, back, open }: Props) {
  const today = dayOf(useToday());
  const [taken, setTaken] = useKept<Taken>(`reading ${spot.id}`);
  const [editing, setEditing] = useState(false);
  const { start, parts } = useMeasuring(setTaken);
  if (taken) {
    return (
      <>
        {parts}
        <NewReading key={taken.at} garden={garden} taken={taken} spot={spot} again={start} close={() => setTaken(undefined)} open={open} />
      </>
    );
  }

  const { reading, old } = lightIn(spot, today);
  const band = reading && bandOf(reading.lux);
  return (
    <Page
      title={spot.name}
      back={back}
      action={
        <button type="button" className="round" aria-label={text.plants.editSpot(spot.name)} onClick={() => setEditing(true)}>
          <Pencil aria-hidden />
        </button>
      }
    >
      <p className="sub">{t.side(spot)}</p>
      {parts}
      <h2 className="label">{t.light}</h2>
      <section className="card">
        {reading ? (
          <>
            <div className="split">
              <p className="big">{text.light.estimate(reading.lux)}</p>
              <p className="meta">{t.measuredOn(dayMeasured(reading))}</p>
            </div>
            <LightScale lux={reading.lux} />
            <p className="note">{old ? t.old(dayMeasured(reading), today, latitudeHere()) : `${text.light.bandLong[band!]}.`}</p>
          </>
        ) : (
          <>
            <p className="name">{t.none}</p>
            <p className="meta">{t.noneMore}</p>
          </>
        )}
        <MeasureButton again={!!reading} start={start} />
      </section>
      <HowTo steps={t.steps} open={!reading} />

      {band && !old && <Living garden={garden} spot={spot} band={band} open={open} />}
      <Readings spot={spot} />
      {editing && <SpotSheet garden={garden} spot={spot} close={() => setEditing(false)} deleted={back} />}
    </Page>
  );
}

/** The button, and a word of advice when the sun is too low for a reading that says much. */
export function MeasureButton({ again, start }: { again: boolean; start: () => void }) {
  const sun = sunAt(useToday(), latitudeHere());
  return (
    <>
      <button type="button" className="btn primary first" onClick={start}>
        <Sun aria-hidden />
        {again ? t.again : text.light.measure}
      </button>
      {sun !== 'high' && <p className="note">{t.sun[sun]}</p>}
    </>
  );
}

interface NewProps {
  garden: Garden;
  taken: Taken;
  /** Where it was taken, when you started from a spot. */
  spot?: Spot;
  again: () => void;
  /** Gets the spot it was saved to, or nothing when it was thrown away. */
  close: (spot?: string) => void;
  open: (page: string | Guide) => void;
}

/** A fresh reading: how bright it is, who would live there, and where to save it. */
export function NewReading({ garden, taken, spot, again, close, open }: NewProps) {
  const { entries } = useLightLog();
  const [picked, setPicked] = useKept<string>(`where ${taken.at}`);
  const gone = picked && picked !== 'new' && !garden.spots.some(({ id }) => id === picked); // deleted meanwhile
  const chosen = (gone ? undefined : picked) ?? spot?.id ?? (garden.spots.length ? undefined : 'new');
  const [draft = NO_SPOT, setDraft] = useKept<SpotDraft>(`spot ${taken.at}`);
  const [seen, setSeen] = useKept<boolean>(`seen ${taken.at}`);
  const cameBack = useRef(seen); // you come back to it, so stay where you were
  const [trouble, setTrouble] = useState<readonly [string, string]>();
  const card = useRef<HTMLElement>(null);
  const ready = !!entries;
  useEffect(() => {
    if (cameBack.current) return;
    if (ready) card.current!.focus({ preventScroll: true });
    scrollTo(0, 0);
    if (ready) setSeen(true);
  }, [ready, setSeen]);
  if (!entries) return null;

  const compared = entries.filter(({ model }) => model === taken.model);
  const lux = taken.lux * factorOf(compared);
  const band = bandOf(lux);
  const sun = sunAt(new Date(taken.at), latitudeHere());
  const place = garden.spots.find(({ id }) => id === chosen);

  async function save() {
    setTrouble(undefined);
    const name = draft.name.trim();
    if (!chosen || (chosen === 'new' && !name)) return setTrouble(t.whereMissing);
    // Typing the name of a spot you have means that spot.
    const made = chosen === 'new' ? (spotCalled(name, garden.spots) ?? { ...draft, id: newId(), name }) : undefined;
    const id = made?.id ?? chosen;
    const reading: Measured = { id: newId(), at: taken.at, lux };
    await changeGarden((now) => withReading(made ? withSpot(now, made) : now, id, reading)).then(
      () => close(id),
      () => setTrouble(text.form.notSaved),
    );
  }
  return (
    <>
      <p className="eyebrow">{t.reading}</p>
      <h1>{spot?.name ?? t.newReading}</h1>
      <section className="card first" ref={card} tabIndex={-1}>
        <p className="huge">{text.light.estimate(lux)}</p>
        <p className="name">{text.light.bandLong[band]}</p>
        <LightScale lux={lux} />
        <p className="note">
          {t.taken(taken.at)} {t.trust[compared.length ? judge(compared).verdict : 'none']}
        </p>
        {!taken.steady && <p className="note">{text.light.unsteady}</p>}
        {sun !== 'high' && <p className="note">{t.sunThen[sun]}</p>}
        {!spot && (
          <div className="form">
            {garden.spots.length > 0 && (
              <Choice
                label={t.where}
                options={[...garden.spots.toSorted((a, b) => a.name.localeCompare(b.name, 'en')).map(({ id, name }) => [id, name] as const), ['new', text.form.newSpot]]}
                value={chosen}
                change={setPicked}
              />
            )}
            {chosen === 'new' && <SpotFields label={garden.spots.length ? text.form.spotName : t.where} spot={draft} change={setDraft} taken={garden.spots} />}
          </div>
        )}
        {trouble && <Alert words={trouble} />}
        <div className="pair">
          <button type="button" className="btn primary" onClick={save}>
            {t.save}
          </button>
          <button type="button" className="btn quiet" onClick={again}>
            {t.tryAgain}
          </button>
        </div>
        <button type="button" className="btn bare" onClick={() => close()}>
          {text.light.discard}
        </button>
      </section>
      <Living garden={garden} spot={place} band={band} open={open} />
    </>
  );
}

/** Who lives in a spot, who would, and what else to get for it. */
function Living({ garden, spot, band, open }: { garden: Garden; spot?: Spot; band: Band; open: (page: string | Guide) => void }) {
  const today = dayOf(useToday());
  const night = spot?.outdoors ? coldestNight(today) : undefined;
  const here = spot ? livingIn(garden, spot, band, night) : [];
  const others = wouldLive(garden, spot, band, night);
  const more = ideas(garden, band, !!spot?.outdoors, night);
  return (
    <>
      {here.length > 0 && (
        <>
          <h2 className="label">{t.here}</h2>
          <Fits plants={here} garden={garden} open={open} />
        </>
      )}
      {band === 'dark' ? (
        <>
          <h2 className="label">{t.would}</h2>
          <section className="card">
            <p className="name">{t.nobody}</p>
            <p className="meta">{t.nobodyMore}</p>
          </section>
        </>
      ) : (
        others.length > 0 && (
          <>
            <h2 className="label">{t.would}</h2>
            <Fits plants={others} garden={garden} open={open} away />
          </>
        )
      )}
      {spot?.outdoors && <p className="note">{night === undefined ? t.lightOnly : t.withNights(night)}</p>}
      {night !== undefined && <Attribution changed />}
      {more.length > 0 && (
        <>
          <h2 className="label">{t.ideas}</h2>
          <GuideRows guides={more} open={open} />
        </>
      )}
    </>
  );
}

const FIT_ICONS: Record<Fit | 'cold', typeof Check> = { good: Check, copes: Minus, dark: X, bright: X, cold: Snowflake };
/** Whether a plant would do well in a light. A word and an icon say it, not only the colour. */
export function FitMark({ fit }: { fit?: Fitting['fit'] }) {
  const Icon = fit && FIT_ICONS[fit];
  return (
    <span className={`verdict ${fit ?? 'unknown'}`}>
      {Icon && <Icon aria-hidden />}
      {fit ? t.fits[fit] : t.notKnown}
    </span>
  );
}

const AT_FIRST = 6;

function Fits({ plants, garden, open, away }: { plants: Fitting[]; garden: Garden; open: (id: string) => void; away?: boolean }) {
  const [all, setAll] = useState(false);
  return (
    <>
      <ul className="card rows">
        {plants.slice(0, all ? undefined : AT_FIRST).map(({ plant, fit }) => (
          <li key={plant.id}>
            <button type="button" className="row" data-opens={plant.id} onClick={() => open(plant.id)}>
              <PlantPicture plant={plant} />
              <span className="main">
                <span className="name">{plant.name}</span>
                {away && <span className="meta">{t.standing(plant, garden.spots.find(({ id }) => id === plant.spot))}</span>}
              </span>
              <FitMark fit={fit} />
              <ChevronRight className="chev" aria-hidden />
            </button>
          </li>
        ))}
      </ul>
      {!all && plants.length > AT_FIRST && (
        <button type="button" className="btn bare" onClick={() => setAll(true)}>
          {text.check.all(plants.length)}
        </button>
      )}
    </>
  );
}

/** Every reading of a spot, so a wrong one can go. */
function Readings({ spot }: { spot: Spot }) {
  const [removing, setRemoving] = useState<Measured>();
  const [failed, setFailed] = useState(false);
  const readings = newest(spot.readings);
  async function remove({ id }: Measured) {
    setRemoving(undefined);
    setFailed(false);
    await changeGarden((now) => withoutReading(now, spot.id, id)).catch(() => setFailed(true));
  }
  if (!readings.length) return null;
  return (
    <>
      <h2 className="label">{text.light.readings}</h2>
      {failed && <Alert words={text.form.notSaved} />}
      <ul className="card rows slim">
        {readings.map((reading) => (
          <li key={reading.id} className="row">
            <span className="main">
              <span className="name">{t.readingOf(reading.lux)}</span>
              <span className="meta">{t.at(reading.at)}</span>
            </span>
            <button type="button" className="round plain" aria-label={t.removeOf(reading.at)} onClick={() => setRemoving(reading)}>
              <Trash2 aria-hidden />
            </button>
          </li>
        ))}
      </ul>
      {removing && <Confirm words={t.removeAsk(removing.at)} act={() => remove(removing)} close={() => setRemoving(undefined)} />}
    </>
  );
}
