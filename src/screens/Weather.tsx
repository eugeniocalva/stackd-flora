import { Check as Tick, ChevronRight, CloudRain, CloudSun, LocateFixed, Snowflake, Sun } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { addDays, changePlant, dayOf, withSpot, type Day, type Garden, type Plant } from '../engine/plants.ts';
import { HOT, type Danger } from '../engine/weather.ts';
import { isSimulated } from '../native/light.ts';
import { faultOf, findPlaces, placeHere, type Place, type WeatherFault } from '../native/weather.ts';
import { pretend, SKIES, type Sky } from '../native/weatherSimulator.ts';
import { changeGarden } from '../store/garden.ts';
import { dangersNow, outsideOf } from '../store/dangers.ts';
import { setReminder, useReminder } from '../store/reminder.ts';
import { daysNow, forecastAge, refreshWeather, setPlace, useWeather, type WeatherState } from '../store/weather.ts';
import { text } from '../text/en.ts';
import { Alert } from '../ui/Alert.tsx';
import { Choice } from '../ui/Choice.tsx';
import { Dialog } from '../ui/Dialog.tsx';
import { TextField } from '../ui/Field.tsx';
import { PlantPicture } from '../ui/PlantPicture.tsx';
import { useToday } from '../ui/useToday.ts';
import { Page } from './Page.tsx';

const t = text.weather;

/** Apple's mark, and the way to its sources. Belongs under everything that shows or uses its weather. */
export function Attribution({ changed }: { changed?: boolean }) {
  const source = useWeather()?.got?.source;
  return (
    <p className="note source">
      {source ? (
        <>
          <picture>
            <source srcSet={source.dark} media="(prefers-color-scheme: dark)" />
            <img src={source.light} alt="Apple Weather" />
          </picture>
          <a href={source.legal} target="_blank" rel="noreferrer">
            {t.sources}
          </a>
        </>
      ) : (
        <span>{t.pretend}</span>
      )}
      {changed && <span>{t.changed}</span>}
    </p>
  );
}

/** On Today: what the weather can do to your plants in the next two days. */
export function Dangers({ garden, now, open }: { garden: Garden; now: Date; open: (id: string) => void }) {
  const today = dayOf(now);
  const [failed, setFailed] = useState(false);
  const [asking, setAsking] = useState<Danger>();
  const [last, setLast] = useState<{ before: Pick<Plant, 'id' | 'coldOk'>[]; words: string; day: Day }>();
  const line = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    line.current?.focus({ preventScroll: true }); // the button you tapped is gone
    line.current?.scrollIntoView({ block: 'nearest' });
  }, [last]);
  const found = dangersNow(garden, now);
  const noted = last?.day === today;
  if (!found.length && !noted) return null;

  /** From now on, only colder nights than this one are worth a warning. */
  const setLimits = (limits: Pick<Plant, 'id' | 'coldOk'>[], then: () => void) => {
    setFailed(false);
    setAsking(undefined);
    return changeGarden((now) => limits.reduce((next, { id, coldOk }) => changePlant(next, id, (plant) => ({ ...plant, coldOk })), now)).then(then, () => setFailed(true));
  };
  function allow({ degrees }: Danger, ids: string[]) {
    const coldOk = Math.floor(degrees);
    const before = garden.plants.filter(({ id }) => ids.includes(id));
    void setLimits(
      ids.map((id) => ({ id, coldOk })),
      () => setLast({ before: before.map(({ id, coldOk }) => ({ id, coldOk })), words: t.allowed(before.map(({ name }) => name), coldOk), day: today }),
    );
  }
  return (
    <>
      <div role="status">
        {noted && (
          <p className="noted" tabIndex={-1} ref={line}>
            <Tick aria-hidden />
            <span className="main">{last.words}</span>
            <button type="button" className="btn save" onClick={() => setLimits(last.before, () => setLast(undefined))}>
              {text.check.undo}
            </button>
          </p>
        )}
      </div>
      {asking && <WhichStay danger={asking} allow={(ids) => allow(asking, ids)} close={() => setAsking(undefined)} />}
      {found.map((danger) => {
        const { kind, plants } = danger;
        const Icon = kind === 'cold' ? Snowflake : Sun;
        return (
          <section key={kind} className="card first" aria-label={t.title(danger, today)}>
            <div className="shown">
              <span className={`tile ${kind === 'cold' ? 'water' : 'sun'}`}>
                <Icon aria-hidden />
              </span>
              <span className="main">
                <span className="name">{t.title(danger, today)}</span>
                <span className="meta">{t.todo[kind]}</span>
              </span>
            </div>
            {kind === 'cold' && (
              <>
                <ul className="rows">
                  {plants.map(({ id }) => {
                    const plant = garden.plants.find((one) => one.id === id)!;
                    return (
                      <li key={id}>
                        <button type="button" className="row" data-opens={id} onClick={() => open(id)}>
                          <PlantPicture plant={plant} />
                          <span className="main">
                            <span className="name">{plant.name}</span>
                            <span className="meta">{t.above(plant)}</span>
                          </span>
                          <ChevronRight className="chev" aria-hidden />
                        </button>
                      </li>
                    );
                  })}
                </ul>
                <button type="button" className="btn quiet" onClick={() => (plants.length > 1 ? setAsking(danger) : allow(danger, [plants[0].id]))}>
                  {t.allow(plants.length)}
                </button>
              </>
            )}
            <Old today={today} />
            <Attribution changed />
          </section>
        );
      })}
      {failed && <Alert words={text.form.notSaved} />}
    </>
  );
}

/** What one plant can take says nothing about the next one, so you choose. */
function WhichStay({ danger: { degrees, plants }, allow, close }: { danger: Danger; allow: (ids: string[]) => void; close: () => void }) {
  const [ids, setIds] = useState<string[]>([]);
  return (
    <Dialog className="sheet" label={t.which} onClose={close}>
      <header className="bar">
        <button type="button" className="btn bare" onClick={close}>
          {text.form.cancel}
        </button>
        <h2 className="name" tabIndex={-1} data-focus>
          {t.which}
        </h2>
        <button type="button" className="btn save" disabled={!ids.length} onClick={() => allow(ids)}>
          {text.form.save}
        </button>
      </header>
      <div className="chips">
        {plants.map(({ id, name }) => (
          <button key={id} type="button" className="chip" aria-pressed={ids.includes(id)} onClick={() => setIds(ids.includes(id) ? ids.filter((one) => one !== id) : [...ids, id])}>
            {name}
          </button>
        ))}
      </div>
      <p className="note">{t.whichMore(Math.floor(degrees))}</p>
    </Dialog>
  );
}

/** Says so when the forecast is not from today: Flora only gets a new one while it is open. */
function Old({ today }: { today: Day }) {
  const age = forecastAge(today, useWeather());
  return age > 0 ? <p className="note">{t.old(addDays(today, -age), today)}</p> : null;
}

/** On Today, for everyone with a spot outside. */
export function WeatherRow({ garden, today, open }: { garden: Garden; today: Day; open: () => void }) {
  const weather = useWeather();
  if (!weather || (!weather.place && !garden.spots.some(({ outdoors }) => outdoors))) return null;
  const now = daysNow(today, weather).find(({ on }) => on === today);
  return (
    <>
      <h2 className="label">{t.name}</h2>
      <section className="card rows">
        <button type="button" className="row" data-opens="weather" onClick={open}>
          <span className="tile">
            <CloudSun aria-hidden />
          </span>
          <span className="main">
            <span className="name">{weather.place?.name ?? t.offer}</span>
            <span className="meta">{!weather.place ? t.offerMore : now ? t.now(now) : weather.loading ? t.loading : t.none}</span>
          </span>
          <ChevronRight className="chev" aria-hidden />
        </button>
      </section>
      {now && <Attribution />}
    </>
  );
}

/** The place, the coming days, and what Flora does with them. */
export function WeatherPage({ garden, back }: { garden: Garden; back: () => void }) {
  const weather = useWeather();
  const [choosing, setChoosing] = useState(false);
  if (!weather) return null;
  const { place } = weather;
  return (
    <Page title={t.name} back={back}>
      <p className="sub">{t.why}</p>
      {place && !choosing ? (
        <Forecast garden={garden} weather={weather} place={place} change={() => setChoosing(true)} />
      ) : (
        <ChoosePlace chosen={() => setChoosing(false)} cancel={place && (() => setChoosing(false))} />
      )}
      {isSimulated && <SimulatorPanel />}
    </Page>
  );
}

function ChoosePlace({ chosen, cancel }: { chosen: () => void; cancel?: () => void }) {
  const [typed, setTyped] = useState('');
  const [places, setPlaces] = useState<Place[]>();
  const [busy, setBusy] = useState(false);
  const [trouble, setTrouble] = useState<readonly [string, string]>();

  async function ask<T>(question: Promise<T>, then: (answer: T) => unknown) {
    setBusy(true);
    setTrouble(undefined);
    setPlaces(undefined);
    await question.then(then, (error: unknown) => setTrouble(t.faults[faultOf(error)]));
    setBusy(false);
  }
  const choose = (place: Place) =>
    setPlace(place).then(chosen, () => setTrouble(text.form.notSaved));
  function find(event: FormEvent) {
    event.preventDefault();
    if (typed.trim() && !busy) void ask(findPlaces(typed), setPlaces);
  }
  return (
    <>
      <form className="card form first" onSubmit={find}>
        <TextField label={t.town} note={t.townHelp} value={typed} set={setTyped} enterKeyHint="search" />
        <button type="submit" className="btn primary" aria-disabled={busy}>
          {t.find}
        </button>
        <button type="button" className="btn quiet" aria-disabled={busy} onClick={() => !busy && ask(placeHere(), choose)}>
          <LocateFixed aria-hidden />
          {t.here}
        </button>
      </form>
      <div role="status">
        {places && !places.length && <p className="note">{t.notFound}</p>}
        {busy && <p className="note">{t.searching}</p>}
      </div>
      {trouble && <Alert words={trouble} />}
      {!!places?.length && (
        <ul className="card rows first">
          {places.map((place) => (
            <li key={`${place.latitude} ${place.longitude}`}>
              <button type="button" className="row" onClick={() => choose(place)}>
                <span className="main">
                  <span className="name">{place.name}</span>
                </span>
                <ChevronRight className="chev" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="note">{t.privacy}</p>
      {cancel && (
        <button type="button" className="btn bare" onClick={cancel}>
          {text.form.cancel}
        </button>
      )}
    </>
  );
}

function Forecast({ garden, weather, place, change }: { garden: Garden; weather: WeatherState; place: Place; change: () => void }) {
  const today = dayOf(useToday());
  const reminder = useReminder();
  const [failed, setFailed] = useState(false);
  const days = daysNow(today, weather).filter(({ on }) => on >= today).slice(0, 7);
  const limits = outsideOf(garden).map(({ limit }) => limit);
  const outside = garden.spots.filter(({ outdoors }) => outdoors);

  function save(act: () => Promise<unknown>) {
    setFailed(false);
    act().catch(() => setFailed(true));
  }
  return (
    <>
      {weather.fault && (
        <Alert words={t.faults[weather.fault]}>
          <button type="button" className="btn quiet first" onClick={() => refreshWeather(true)}>
            {t.retry}
          </button>
        </Alert>
      )}
      {failed && <Alert words={text.form.notSaved} />}
      <h2 className="label">{place.name}</h2>
      {days.length > 0 ? (
        <>
          <ul className="card rows slim days">
            {days.map((day) => {
              const cold = day.night !== undefined && limits.some((limit) => day.night! < limit);
              const Icon = cold ? Snowflake : day.high >= HOT ? Sun : day.rain + day.coming >= 1 ? CloudRain : CloudSun;
              return (
                <li key={day.on} className="row">
                  <Icon className={cold ? 'wet' : 'chev'} aria-hidden />
                  <span className="main">
                    <span className="name">{t.day(day.on, today)}</span>
                    <span className="meta">{t.details(day)}</span>
                  </span>
                  {cold && <span className="verdict cold">{t.tooCold}</span>}
                </li>
              );
            })}
          </ul>
          <Old today={today} />
          <Attribution />
        </>
      ) : (
        <p className="card" role="status">
          {weather.loading ? t.loading : t.none}
        </p>
      )}
      <button type="button" className="btn quiet first" onClick={change}>
        {t.change}
      </button>
      <button type="button" className="btn bare" onClick={() => save(() => setPlace(undefined))}>
        {t.forget}
      </button>

      {reminder && (
        <>
          <h2 className="label">{t.warnings}</h2>
          <section className="card">
            <Choice label={t.warn} options={text.reminder.sides} value={reminder.warn ? 'on' : 'off'} change={(side) => save(() => setReminder({ warn: side === 'on' }))} />
            <p className="note">{t.warnMore}</p>
            {reminder.warn && reminder.allowed === 'denied' && <Alert words={text.reminder.refused} />}
          </section>
        </>
      )}
      <h2 className="label">{t.rain}</h2>
      <section className="card form">
        {outside.map((spot) => (
          <Choice
            key={spot.id}
            label={text.form.rain(spot.name)}
            options={text.form.rainSides}
            value={spot.rain === undefined ? undefined : spot.rain ? 'yes' : 'no'}
            change={(side) => save(() => changeGarden((now) => withSpot(now, { ...spot, rain: side === 'yes' })))}
          />
        ))}
        <p className="meta">{outside.length ? t.rainMore : t.noSpot}</p>
      </section>
    </>
  );
}

/** Only in a browser: chooses the pretend weather. */
function SimulatorPanel() {
  const s = t.simulator;
  const [choice, setChoice] = useState<string>(pretend.fault === 'none' ? pretend.sky : pretend.fault);
  function choose(value: string) {
    const isSky = (SKIES as readonly string[]).includes(value);
    if (isSky) pretend.sky = value as Sky;
    pretend.fault = isSky ? 'none' : (value as WeatherFault);
    setChoice(value);
    void refreshWeather(true);
  }
  return (
    <section className="card simulator first">
      <p className="name">{text.simulator.title}</p>
      <p className="meta">{s.more}</p>
      <label className="field first">
        {s.sky}
        <select className="input" value={choice} onChange={(event) => choose(event.target.value)}>
          {Object.entries({ ...s.skies, ...s.faults }).map(([value, name]) => (
            <option key={value} value={value}>
              {name}
            </option>
          ))}
        </select>
      </label>
    </section>
  );
}
