import { useState } from 'react';
import { addDays, newId, withCheck, withoutCheck, type Check, type Day, type Garden, type Plant } from '../engine/plants.ts';
import { weathered } from '../store/checks.ts';
import { changeGarden } from '../store/garden.ts';
import { text } from '../text/en.ts';
import { Alert } from '../ui/Alert.tsx';
import { Choice } from '../ui/Choice.tsx';
import { Confirm } from '../ui/Confirm.tsx';
import { Dialog } from '../ui/Dialog.tsx';
import { DayField } from '../ui/Field.tsx';

const t = text.check;

interface Props {
  plant: Plant;
  today: Day;
  /** The one to correct. Without it, this notes a watering from before today. */
  check?: Check;
  saved?: (check: Check) => void;
  close: () => void;
}

export function CheckSheet({ plant, today, check, saved, close }: Props) {
  const [draft, setDraft] = useState<Check>(() => check ?? { id: newId(), on: addDays(today, -1), found: 'dry' });
  const [failed, setFailed] = useState(false);
  const [asking, setAsking] = useState(false);
  const title = check ? t.editTitle : t.addTitle;

  async function change(update: (garden: Garden) => Garden, then?: (check: Check) => void) {
    setFailed(false);
    try {
      await changeGarden(update);
      close();
      then?.(draft);
    } catch {
      setFailed(true);
    }
  }
  return (
    <Dialog className="sheet" label={title} onClose={close}>
      <header className="bar">
        <button type="button" className="btn bare" onClick={close}>
          {text.form.cancel}
        </button>
        <h2 className="name" tabIndex={-1} data-focus>
          {title}
        </h2>
        <button type="button" className="btn save" onClick={() => change((garden) => withCheck(garden, plant.id, weathered(draft, plant.id, garden)), saved)}>
          {text.form.save}
        </button>
      </header>
      {failed && <Alert words={text.form.notSaved} />}
      <div className="form">
        <DayField label={t.when} value={draft.on} max={today} set={(on) => on && setDraft({ ...draft, on })} />
        <Choice label={t.what} options={t.options} value={draft.found} change={(found) => found && setDraft({ ...draft, found })} />
      </div>
      {check && (
        <button type="button" className="btn danger" onClick={() => setAsking(true)}>
          {t.remove}
        </button>
      )}
      {asking && (
        <Confirm
          words={t.removeAsk}
          act={() => {
            setAsking(false);
            void change((garden) => withoutCheck(garden, plant.id, check!.id));
          }}
          close={() => setAsking(false)}
        />
      )}
    </Dialog>
  );
}
