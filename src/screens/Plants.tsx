import { ChevronRight, Pencil } from 'lucide-react';
import { useState } from 'react';
import { bySpot, STATUSES, withStatus, type Garden, type Plant, type Spot, type Status } from '../engine/plants.ts';
import type { Name } from '../library/search.ts';
import type { Guide } from '../library/types.ts';
import { retryGarden, useGarden } from '../store/garden.ts';
import { text } from '../text/en.ts';
import { Alert } from '../ui/Alert.tsx';
import { Choice } from '../ui/Choice.tsx';
import { Empty, Monstera } from '../ui/Empty.tsx';
import { PlantPicture } from '../ui/PlantPicture.tsx';
import { walk, type Trail } from '../ui/trail.ts';
import { MyPlant } from './MyPlant.tsx';
import { GuidePage, NamePage } from './PlantPage.tsx';
import { idOf } from './Results.tsx';
import { SpotSheet } from './SpotSheet.tsx';

const t = text.plants;

/** One of your plants by its id, or a page of the library opened from it. */
type Opened = string | Guide | Name;

export interface PlantsView {
  status: Status;
  trail: Trail<Opened>;
}
export const PLANTS_START: PlantsView = { status: 'home', trail: [] };

interface Props {
  view: PlantsView;
  change: (part: Partial<PlantsView>) => void;
  /** Adds a plant to the list that is open. */
  add: (status: Status) => void;
}

/** The app keeps the view, so the same plant is still open after a look at another tab. */
export function Plants({ view, change, add }: Props) {
  const { garden, fault } = useGarden();
  const { open, back } = walk<Opened>(
    view.trail,
    (trail) => change({ trail }),
    (page) => (typeof page === 'string' ? page : idOf(page)),
  );
  if (fault) {
    return (
      <>
        <h1>{t.title}</h1>
        <Alert words={t.cannotOpen[fault]}>
          <button type="button" className="btn quiet first" onClick={retryGarden}>
            {t.retry}
          </button>
        </Alert>
      </>
    );
  }
  if (!garden) return null;

  const page = view.trail.at(-1)?.page;
  if (page && typeof page !== 'string') {
    return 'genus' in page ? <NamePage key={page.name} plant={page} back={back} open={open} /> : <GuidePage key={page.id} guide={page} back={back} />;
  }
  const plant = garden.plants.find((one) => one.id === page);
  if (plant) return <MyPlant key={plant.id} garden={garden} plant={plant} back={back} open={open} />;
  return <List garden={garden} status={view.status} show={(status) => change({ status })} open={open} add={add} />;
}

interface ListProps {
  garden: Garden;
  status: Status;
  show: (status: Status) => void;
  open: (id: string) => void;
  add: (status: Status) => void;
}

function List({ garden, status, show, open, add }: ListProps) {
  const [editing, setEditing] = useState<Spot>();
  const plants = withStatus(garden.plants, status);
  const [title, more] = garden.plants.length ? t.none[status] : t.empty;
  return (
    <>
      <h1>{t.title}</h1>
      {garden.plants.length > 0 && (
        <Choice
          label={t.show}
          quiet
          options={STATUSES.map((one) => [one, t.count(t.lists[one], garden.plants.filter((plant) => plant.status === one).length)] as const)}
          value={status}
          change={(one) => one && show(one)}
        />
      )}
      {plants.length === 0 ? (
        <div className="first">
          <Empty drawing={<Monstera />} title={title} more={more}>
            <button type="button" className="btn primary first" onClick={() => add(status)}>
              {t.add}
            </button>
          </Empty>
        </div>
      ) : status === 'home' ? (
        bySpot(garden).map(({ spot, plants: here }) => (
          <section key={spot?.id ?? 'none'}>
            <div className="spot">
              <h2 className="label">{spot ? text.myPlant.spot(spot) : t.noSpot}</h2>
              {spot && (
                <button type="button" aria-label={t.editSpot(spot.name)} onClick={() => setEditing(spot)}>
                  <Pencil aria-hidden />
                </button>
              )}
            </div>
            {here.length ? <Rows plants={here} open={open} /> : <p className="card meta">{t.emptySpot}</p>}
          </section>
        ))
      ) : (
        <div className="first">
          <Rows plants={plants} open={open} />
        </div>
      )}
      {editing && <SpotSheet garden={garden} spot={editing} close={() => setEditing(undefined)} />}
    </>
  );
}

function Rows({ plants, open }: { plants: Plant[]; open: (id: string) => void }) {
  return (
    <ul className="card rows">
      {plants.map((plant) => (
        <li key={plant.id}>
          <button type="button" className="row" data-opens={plant.id} onClick={() => open(plant.id)}>
            <PlantPicture plant={plant} />
            <span className="main">
              <span className="name">{plant.name}</span>
              <RowMeta plant={plant} />
            </span>
            <ChevronRight className="chev" aria-hidden />
          </button>
        </li>
      ))}
    </ul>
  );
}

/** What tells this plant from the others: how it left, where it can be bought, its cultivar or its scientific name. */
function RowMeta({ plant }: { plant: Plant }) {
  if (plant.status === 'past') return <span className="meta">{text.myPlant.standing(plant)}</span>;
  const shop = plant.status !== 'home' && [plant.seller, plant.price].filter(Boolean).join(', ');
  if (shop) return <span className="meta">{shop}</span>;
  if (plant.cultivar) return <span className="meta">{text.myPlant.cultivar(plant.cultivar)}</span>;
  if (!plant.species || plant.species === plant.name) return null;
  return (
    <i className="meta" lang="la">
      {plant.species}
    </i>
  );
}
