import { useState } from 'react';
import { dayOf, spotCalled, withoutSpot, withSpot, type Garden, type Spot } from '../engine/plants.ts';
import { changeGarden } from '../store/garden.ts';
import { text } from '../text/en.ts';
import { Alert } from '../ui/Alert.tsx';
import { Choice } from '../ui/Choice.tsx';
import { Confirm } from '../ui/Confirm.tsx';
import { Dialog } from '../ui/Dialog.tsx';
import { TextField } from '../ui/Field.tsx';

const t = text.form;

export type SpotDraft = Omit<Spot, 'id'>;
export const NO_SPOT: SpotDraft = { name: '', outdoors: false };

/** Renames a spot, moves it outdoors, or deletes it. */
export function SpotSheet({ garden, spot, close, deleted = close }: { garden: Garden; spot: Spot; close: () => void; deleted?: () => void }) {
  const [draft, setDraft] = useState(spot);
  const [asking, setAsking] = useState(false);
  const [trouble, setTrouble] = useState<readonly [string, string]>();
  const others = garden.spots.filter((other) => other.id !== spot.id);
  const plants = garden.plants.filter((plant) => plant.spot === spot.id).length;
  const readings = spot.readings?.length ?? 0;

  async function change(update: (garden: Garden) => Garden, then = close) {
    setAsking(false);
    setTrouble(undefined);
    await changeGarden(update).then(then, () => setTrouble(t.notSaved));
  }
  function save() {
    const name = draft.name.trim();
    if (!name) return setTrouble(t.spotMissing);
    if (spotCalled(name, others)) return setTrouble(t.spotTaken(name));
    void change((now) => withSpot(now, { ...draft, name }, dayOf(new Date())));
  }

  return (
    <Dialog className="sheet" label={t.editSpot} onClose={close}>
      <header className="bar">
        <button type="button" className="btn bare" onClick={close}>
          {t.cancel}
        </button>
        <h2 className="name" tabIndex={-1} data-focus>
          {t.editSpot}
        </h2>
        <button type="button" className="btn save" onClick={save}>
          {t.save}
        </button>
      </header>
      {trouble && <Alert words={trouble} />}
      <div className="form">
        <SpotFields label={t.spotName} spot={draft} change={(part) => setDraft({ ...draft, ...part })} taken={garden.spots} />
      </div>
      <button type="button" className="btn danger" onClick={() => (plants || readings ? setAsking(true) : change((now) => withoutSpot(now, spot.id), deleted))}>
        {t.removeSpot}
      </button>
      {asking && (
        <Confirm words={t.removeSpotAsk(spot.name, plants, readings)} act={() => change((now) => withoutSpot(now, spot.id), deleted)} close={() => setAsking(false)} />
      )}
    </Dialog>
  );
}

/** Name of a spot, and whether it is outside. */
export function SpotFields({ label, spot, change, taken, wrong }: { label: string; spot: SpotDraft; change: (spot: SpotDraft) => void; taken: Spot[]; wrong?: string }) {
  const ideas = t.spotIdeas.filter(({ name }) => !spotCalled(name, taken));
  return (
    <>
      <div>
        <TextField label={label} note={t.spotHelp} wrong={wrong} value={spot.name} set={(name) => change({ ...spot, name })} maxLength={60} />
        {!spot.name && ideas.length > 0 && (
          <div className="chips">
            {ideas.map((idea) => (
              <button key={idea.name} type="button" className="chip" onClick={() => change(idea)}>
                {idea.name}
              </button>
            ))}
          </div>
        )}
      </div>
      <div hidden={!spot.name}>
        <Choice
          label={t.where}
          options={t.sides}
          value={spot.outdoors ? 'out' : 'in'}
          change={(side) => side && change({ ...spot, outdoors: side === 'out' })}
        />
        {spot.outdoors && <p className="note">{t.outdoorsHelp}</p>}
      </div>
      {spot.name && spot.outdoors && (
        <Choice
          label={t.rain()}
          options={t.rainSides}
          value={spot.rain === undefined ? undefined : spot.rain ? 'yes' : 'no'}
          change={(side) => change({ ...spot, rain: side === 'yes' })}
        />
      )}
    </>
  );
}
