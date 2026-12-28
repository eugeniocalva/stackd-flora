import { ChevronRight, Scale } from 'lucide-react';
import type { ReactNode } from 'react';
import { GOAL, judge } from '../engine/experiment.ts';
import { bandOf } from '../engine/light.ts';
import { bySpot, dayOf, type Garden } from '../engine/plants.ts';
import { useGarden } from '../store/garden.ts';
import { latitudeHere, lightIn } from '../store/light.ts';
import { useLightLog } from '../store/lightLog.ts';
import { text } from '../text/en.ts';
import { BAND_ICONS } from '../ui/LightScale.tsx';
import type { Trail } from '../ui/trail.ts';
import { useKept } from '../ui/useKept.ts';
import { useToday } from '../ui/useToday.ts';
import { HowTo, useMeasuring, type Taken } from './Measuring.tsx';
import { CannotOpen, openedPage, walkPlants, type Opened } from './Opened.tsx';
import { MeasureButton, NewReading } from './SpotPage.tsx';

const t = text.measure;

/** Measure anywhere, and see the light in each of your spots. */
export function Light({ trail, change }: { trail: Trail<Opened>; change: (trail: Trail<Opened>) => void }) {
  const { garden, fault } = useGarden();
  const steps = walkPlants(trail, change);
  if (!garden && !fault) return null;
  if (garden) return openedPage(garden, trail, steps) || <Spots garden={garden} open={steps.open} />;
  return (
    <>
      <h1>{t.title}</h1>
      <CannotOpen fault={fault!} />
    </>
  );
}

function Spots({ garden, open }: { garden: Garden; open: (page: Opened, too?: () => void) => void }) {
  const today = dayOf(useToday());
  const [taken, setTaken] = useKept<Taken>('reading');
  const { start, parts } = useMeasuring(setTaken);
  if (taken) {
    const close = (spot?: string) => {
      if (spot) open({ spot }, () => setTaken(undefined));
      else setTaken(undefined);
    };
    return (
      <>
        {parts}
        <NewReading key={taken.at} garden={garden} taken={taken} again={start} close={close} open={open} />
      </>
    );
  }
  const spots = bySpot(garden).flatMap(({ spot, plants }) => (spot ? [{ spot, count: plants.length, ...lightIn(spot, today) }] : []));
  return (
    <>
      <h1>{t.title}</h1>
      <p className="sub">{t.why}</p>
      {parts}
      <MeasureButton again={false} start={start} />
      <HowTo steps={t.steps} open={!spots.some(({ reading }) => reading)} />
      {spots.length > 0 && (
        <>
          <h2 className="label">{t.yourSpots}</h2>
          <ul className="card rows">
            {spots.map(({ spot, count, reading, old }) => {
              const Icon = BAND_ICONS[reading ? bandOf(reading.lux) : 'medium'];
              return (
                <li key={spot.id}>
                  <button type="button" className="row" data-opens={spot.id} onClick={() => open({ spot: spot.id })}>
                    <span className={`tile ${reading && !old ? 'sun' : 'plain'}`}>
                      <Icon aria-hidden />
                    </span>
                    <span className="main">
                      <span className="name">{spot.name}</span>
                      <span className="meta">{t.spotMeta(reading, old, count, today, latitudeHere())}</span>
                    </span>
                    <ChevronRight className="chev" aria-hidden />
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
      <CompareRow open={() => open({ compare: true })} />
    </>
  );
}

/** Leads to the comparison with a lux meter. On Today it is gone once there is a verdict. */
export function CompareRow({ open, untilDone, children }: { open: () => void; untilDone?: boolean; children?: ReactNode }) {
  const { entries } = useLightLog();
  if (!entries) return null;
  const { spots, verdict } = judge(entries);
  const done = untilDone && verdict !== 'collecting';
  if (done && !children) return null;
  return (
    <>
      <h2 className="label">{text.today.testing}</h2>
      <section className="card rows">
        {children}
        {!done && (
          <button type="button" className="row" data-opens="compare" onClick={open}>
            <span className="tile plain">
              <Scale aria-hidden />
            </span>
            <span className="main">
              <span className="name">{text.light.title}</span>
              <span className="meta">
                {text.light.count(entries.length, GOAL.readings)}, {text.light.spots(spots, GOAL.spots)}
              </span>
            </span>
            <ChevronRight className="chev" aria-hidden />
          </button>
        )}
      </section>
    </>
  );
}
