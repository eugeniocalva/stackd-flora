// "What plant is this?": the plants your photo may show. You choose, Flora never does.
import { ChevronRight, ScanSearch } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { dayOf } from '../engine/plants.ts';
import { photoOf } from '../library/photos.ts';
import { hasCare, type Suggestion } from '../library/recognise.ts';
import type { Name } from '../library/search.ts';
import type { Guide } from '../library/types.ts';
import type { NewPhoto } from '../store/photos.ts';
import { useRecognised } from '../store/recognise.ts';
import { text } from '../text/en.ts';
import { Alert } from '../ui/Alert.tsx';
import { PhotoInput } from '../ui/PhotoInput.tsx';
import { NoPhoto } from '../ui/PlantPicture.tsx';
import { useToday } from '../ui/useToday.ts';
import { idOf } from './Results.tsx';

const t = text.recognise;
const MOST_PHOTOS = 3;
/** Lockdown Mode can switch off what the model runs on. */
const able = () => typeof WebAssembly === 'object';

/** Asks for one photo. Says so when Flora cannot open it. */
function AskPhoto({ label, icon, add, opens }: { label: string; icon?: ReactNode; add: (photo: NewPhoto) => void; opens?: string }) {
  const today = dayOf(useToday());
  const [failed, setFailed] = useState(false);
  const here = useRef(false); // you may go back while a large photo is being opened
  useEffect(() => {
    here.current = true;
    return () => void (here.current = false);
  }, []);
  return (
    <>
      <PhotoInput className="btn quiet" label={label} today={today} add={([photo]) => void (here.current && add(photo))} failed={setFailed} opens={opens}>
        {icon}
        {label}
      </PhotoInput>
      {failed && (
        <p className="wrong" role="alert">
          {text.photo.unreadable.join('. ')}
        </p>
      )}
    </>
  );
}

export const RecogniseButton = ({ add }: { add: (photo: NewPhoto) => void }) => (
  <div className="recognise">
    <AskPhoto label={t.button} icon={<ScanSearch aria-hidden />} add={add} opens="photo" />
  </div>
);

interface Props {
  /** Up to three of the same plant. */
  photos: NewPhoto[];
  add: (photo: NewPhoto) => void;
  pick: (plant: Guide | Name) => void;
  /** Back to the search. */
  none: () => void;
}

export function Recognised({ photos, add, pick, none }: Props) {
  const { found, failed, retry } = useRecognised(photos);
  const first = found?.sure ? 1 : found?.plants.length;
  // When you come back from a plant they are there already, so they do not arrive again.
  const [waited, setWaited] = useState(!found);
  if (!found && !waited) setWaited(true);
  const list = `card rows matches${waited ? ' arriving' : ''}`;
  return (
    <>
      <div className="seen">
        {photos.map((photo, i) => (
          <img key={photo.id} src={photo.small} alt={t.yours(i + 1, photos.length)} />
        ))}
      </div>
      {!failed && (
        <p className="label" role="status">
          {found ? (found.sure ? t.sure : t.unsure(found.plants.length)) : t.looking(photos.length)}
        </p>
      )}
      {failed && (
        <Alert words={able() ? t.failed : t.unable}>
          {able() && (
            <button type="button" className="btn quiet first" onClick={retry}>
              {t.retry}
            </button>
          )}
        </Alert>
      )}
      {found && (
        <>
          <Matches className={list} plants={found.plants.slice(0, first)} pick={pick} />
          {found.plants.length > first! && (
            <>
              <p className="label">{t.others}</p>
              <Matches className={list} plants={found.plants.slice(first)} pick={pick} />
            </>
          )}
          <p className="note">{t.compare}</p>
          <p className="note">{t.limits}</p>
        </>
      )}
      {(found || failed) && (
        <div className="after">
          {found && photos.length < MOST_PHOTOS && <AskPhoto label={t.another} add={add} />}
          <button type="button" className="btn quiet" onClick={none}>
            {found ? t.none : t.byName}
          </button>
          {found && photos.length < MOST_PHOTOS && <p className="note">{t.anotherWhy}</p>}
        </div>
      )}
    </>
  );
}

const Matches = ({ className, plants, pick }: { className: string; plants: Suggestion[]; pick: Props['pick'] }) => (
  <ul className={className}>
    {plants.map(({ plant }) => {
      const guide = 'genus' in plant ? undefined : plant;
      const common = guide?.common ?? plant.common;
      return (
        <li key={plant.name}>
          <button type="button" className="row" data-opens={idOf(plant)} onClick={() => pick(plant)}>
            {guide ? <img className="tile" src={photoOf(guide.id)} alt="" decoding="async" /> : <NoPhoto small />}
            <span className="main">
              {common && <span className="name">{common}</span>}
              <i className={common ? 'meta' : 'name'} lang="la">
                {plant.name}
              </i>
              {!guide && <span className="meta">{hasCare(plant.name) ? text.care.byGenus : t.noCare}</span>}
            </span>
            <ChevronRight className="chev" aria-hidden />
          </button>
        </li>
      );
    })}
  </ul>
);
