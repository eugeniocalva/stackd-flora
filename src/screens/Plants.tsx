import { ChevronRight, Pencil } from 'lucide-react';
import { useState } from 'react';
import { bySpot, STATUSES, withStatus, type Garden, type Plant, type Spot, type Status } from '../engine/plants.ts';
import { doing, pattern, rescueOf } from '../engine/rescue.ts';
import { useGarden } from '../store/garden.ts';
import { text } from '../text/en.ts';
import { MOST, type Card } from '../ui/card.ts';
import { Choice } from '../ui/Choice.tsx';
import { Empty, Monstera } from '../ui/Empty.tsx';
import { PlantPicture } from '../ui/PlantPicture.tsx';
import type { Trail } from '../ui/trail.ts';
import { BackupRow } from './Backup.tsx';
import { CardSheet } from './CardSheet.tsx';
import { CannotOpen, openedPage, walkPlants, type Opened } from './Opened.tsx';
import { onCard } from './onCard.ts';
import { SpotSheet } from './SpotSheet.tsx';

const t = text.plants;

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
  const steps = walkPlants(view.trail, (trail) => change({ trail }));
  if (fault) {
    return (
      <>
        <h1>{t.title}</h1>
        <CannotOpen fault={fault} />
      </>
    );
  }
  if (!garden) return null;
  const page = openedPage(garden, view.trail, steps);
  if (page) return page;
  return <List garden={garden} status={view.status} show={(status) => change({ status })} open={steps.open} backup={() => steps.open({ backup: true })} add={add} />;
}

interface ListProps {
  garden: Garden;
  status: Status;
  show: (status: Status) => void;
  open: (id: string) => void;
  backup: () => void;
  add: (status: Status) => void;
}

function List({ garden, status, show, open, backup, add }: ListProps) {
  const [editing, setEditing] = useState<Spot>();
  const [sharing, setSharing] = useState(false);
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
          {status === 'past' && <Pattern plants={plants} />}
          <Rows plants={plants} open={open} />
          {status === 'wishlist' && (
            <button type="button" className="btn quiet first" onClick={() => setSharing(true)}>
              {text.card.shareList}
            </button>
          )}
        </div>
      )}
      <BackupRow open={backup} />
      {sharing && <CardSheet card={listCard(plants)} about={text.card.list} close={() => setSharing(false)} />}
      {editing && <SpotSheet garden={garden} spot={editing} close={() => setEditing(undefined)} />}
    </>
  );
}

const listCard = (plants: Plant[]): Card => ({
  kind: 'list',
  title: text.card.list,
  plants: plants.map(onCard),
  more: plants.length > MOST ? text.card.more(plants.length - MOST) : undefined,
  by: text.card.by,
});

/** What went wrong more than once. */
function Pattern({ plants }: { plants: Plant[] }) {
  const found = pattern(plants);
  if (!found) return null;
  return (
    <section className="card">
      <p className="name">{text.health.pattern(found)}</p>
      <p className="meta">{text.health.advice[found.cause]}</p>
    </section>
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
  const rescue = rescueOf(plant);
  if (rescue) return <span className="meta">{text.health.short(doing(plant)!, rescue.cause)}</span>;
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
