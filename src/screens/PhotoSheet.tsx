import { useState } from 'react';
import { changePlant, coverOf, dayOf, type Photo, type Plant } from '../engine/plants.ts';
import { changeGarden } from '../store/garden.ts';
import { dropPhotos, usePhoto } from '../store/photos.ts';
import { text } from '../text/en.ts';
import { Alert } from '../ui/Alert.tsx';
import { Confirm } from '../ui/Confirm.tsx';
import { Dialog } from '../ui/Dialog.tsx';
import { DayField } from '../ui/Field.tsx';
import { useToday } from '../ui/useToday.ts';

const t = text.photo;

/** One photo of a plant, as large as it goes. */
export function PhotoSheet({ plant, photo, close }: { plant: Plant; photo: Photo; close: () => void }) {
  const src = usePhoto(photo.id);
  const today = dayOf(useToday());
  const [asking, setAsking] = useState(false);
  const [failed, setFailed] = useState(false);

  async function change(update: (plant: Plant) => Plant, then?: () => void) {
    setAsking(false);
    setFailed(false);
    await changeGarden((garden) => changePlant(garden, plant.id, update)).then(then, () => setFailed(true));
  }
  return (
    <Dialog className="sheet" label={t.title} onClose={close}>
      {failed && <Alert words={text.form.notSaved} />}
      {src === '' ? <p className="sub">{t.gone}</p> : <img className="whole" src={src} alt={t.of(plant.name, photo.on)} />}
      <div className="form">
        <DayField
          label={t.taken}
          value={photo.on}
          max={today}
          set={(on) => on && change((now) => ({ ...now, photos: now.photos.map((one) => (one.id === photo.id ? { ...one, on } : one)) }))}
        />
      </div>
      {coverOf(plant)?.id === photo.id ? (
        <p className="note">{t.isMain}</p>
      ) : (
        src !== '' && (
          <button type="button" className="btn quiet" onClick={() => change((now) => ({ ...now, cover: photo.id }))}>
            {t.makeMain}
          </button>
        )
      )}
      <button type="button" className="btn danger" onClick={() => setAsking(true)}>
        {t.remove}
      </button>
      <button type="button" className="btn primary" data-focus onClick={close}>
        {t.done}
      </button>
      {asking && (
        <Confirm
          words={t.removeAsk}
          act={() =>
            change(
              ({ cover, ...now }) => ({ ...now, ...(cover !== photo.id && { cover }), photos: now.photos.filter((one) => one.id !== photo.id) }),
              () => {
                void dropPhotos([photo]);
                close();
              },
            )
          }
          close={() => setAsking(false)}
        />
      )}
    </Dialog>
  );
}
