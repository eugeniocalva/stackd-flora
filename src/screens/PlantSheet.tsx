import { Camera, ChevronDown } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode, type Ref } from 'react';
import {
  dayOf, ENDS, freeName, isNameOf, LONGEST_NAME, MATERIALS, newId, POT_SIZES, spotCalled, STATUSES, tidy, withoutPlant, withPlant, withSpot,
  type Garden, type Kind, type Plant, type Spot, type Status,
} from '../engine/plants.ts';
import { lossNow } from '../engine/rescue.ts';
import { LOSSES } from '../engine/symptoms.ts';
import { kindOf, knownAs } from '../library/library.ts';
import { findGuides, findNames } from '../library/search.ts';
import { changeGarden } from '../store/garden.ts';
import { dropPhotos, keepPhotos, type NewPhoto } from '../store/photos.ts';
import { text } from '../text/en.ts';
import { Alert } from '../ui/Alert.tsx';
import { Choice } from '../ui/Choice.tsx';
import { Confirm } from '../ui/Confirm.tsx';
import { Dialog } from '../ui/Dialog.tsx';
import { DayField, TextField } from '../ui/Field.tsx';
import { PhotoInput } from '../ui/PhotoInput.tsx';
import { PlantPicture } from '../ui/PlantPicture.tsx';
import { SearchField } from '../ui/SearchField.tsx';
import { useToday } from '../ui/useToday.ts';
import { GuideRows, NameRows, Nothing, STEP } from './Results.tsx';
import { Recognised, RecogniseButton } from './Recognise.tsx';
import { NO_SPOT, SpotFields, type SpotDraft } from './SpotSheet.tsx';

const t = text.form;

/** What a new plant starts with: nothing, a kind from the library, or the list you were looking at. */
export interface Start {
  kind?: Kind;
  /** The one it was recognised by. */
  photo?: NewPhoto;
  status?: Status;
}

interface Props {
  garden: Garden;
  /** Changes this plant. Without it, a new one is added. */
  plant?: Plant;
  start?: Start;
  saved: (plant: Plant) => void;
  deleted?: () => void;
  close: () => void;
}

export function PlantSheet({ garden, plant, start = {}, saved, deleted, close }: Props) {
  const today = dayOf(useToday());
  const others = garden.plants.filter((other) => other.id !== plant?.id);
  const fresh = ({ name, ...kind }: Kind): Plant => ({ id: newId(), name: freeName(name.slice(0, LONGEST_NAME), others), ...kind, status: start.status ?? 'home', photos: [] });

  const [draft, setDraft] = useState(() => plant ?? (start.kind && fresh(start.kind)));
  const [before, setBefore] = useState(draft); // what Cancel goes back to
  const [picking, setPicking] = useState(!draft);
  const [newSpot, setNewSpot] = useState<SpotDraft | undefined>(garden.spots.length ? undefined : NO_SPOT);
  // Under a name of its own: the library still has this photo, and may give it to another plant.
  const [given] = useState(() => start.photo && { ...start.photo, id: newId() });
  const [photo, setPhoto] = useState(given);
  const [seen, setSeen] = useState<NewPhoto[]>([]); // photos to recognise the plant by
  const [asking, setAsking] = useState<'discard' | 'delete'>();
  const [trouble, setTrouble] = useState<'name' | 'spot' | 'photo' | 'save'>();
  const [saving, setSaving] = useState(false);
  const [opening, setOpening] = useState(false); // saving now would leave the photo behind
  const title = useRef<HTMLHeadingElement>(null);
  const name = useRef<HTMLInputElement>(null);
  const top = useRef<HTMLDivElement>(null);
  const looked = useRef(false); // back from recognising, you search

  // Another step, or something went wrong: both start at the top of the sheet.
  const failed = trouble === 'save';
  const looking = picking && seen.length > 0;
  useEffect(() => {
    top.current!.parentElement!.scrollTo(0, 0);
  }, [picking, failed, looking]);
  useEffect(() => {
    if (looking) title.current!.focus();
    else if (picking && looked.current) top.current!.parentElement!.querySelector<HTMLElement>('[data-focus]')!.focus();
    looked.current = looking;
    if (picking) return;
    if (name.current!.value) title.current!.focus();
    else name.current!.focus();
  }, [picking, looking]);

  function pick(kind: Kind) {
    if (draft) {
      const old = knownAs(draft);
      const called = !draft.name.trim() || (old && isNameOf(draft.name, kindOf(old).name)) ? freeName(kind.name.slice(0, LONGEST_NAME), others) : draft.name;
      setDraft({ ...draft, species: kind.species, guide: kind.guide, name: called });
    } else {
      const made = fresh(kind);
      setBefore(made);
      setDraft(made);
    }
    setPicking(false);
  }

  /** The photo you recognised it by becomes its first one. */
  function keepSeen() {
    if (!photo || !draft) setPhoto(seen[0]); // one you chose in the form stays
    setSeen([]);
  }

  function cancel() {
    if (saving) return;
    if (looking) return setSeen([]);
    if (picking && draft) return setPicking(false);
    const changed = photo !== given || (draft && (JSON.stringify(tidy(draft, today)) !== JSON.stringify(tidy(before!, today)) || newSpot?.name.trim()));
    if (changed) setAsking('discard');
    else close();
  }

  async function save() {
    setTrouble(undefined);
    if (!draft!.name.trim()) {
      setTrouble('name');
      // Left to scroll by itself, an iPhone can stop with the name behind the bar.
      name.current!.focus({ preventScroll: true });
      return name.current!.scrollIntoView({ block: 'center' });
    }
    if (draft!.status === 'home' && newSpot && garden.spots.length && !newSpot.name.trim()) {
      setTrouble('spot'); // you chose "New spot"
      return top.current!.parentElement!.querySelector('[data-spot]')!.scrollIntoView({ block: 'center' });
    }
    setSaving(true);
    try {
      const wanted = draft!.status === 'home' ? newSpot?.name.trim() : undefined;
      const spot = wanted ? (spotCalled(wanted, garden.spots) ?? { ...newSpot!, id: newId(), name: wanted }) : undefined;
      const photos = [...draft!.photos, ...(photo ? await keepPhotos([photo]) : [])];
      const done = tidy({ ...draft!, photos, ...(spot && { spot: spot.id }) }, today);
      await changeGarden((now) => withPlant(spot ? withSpot(now, spot) : now, done, today));
      saved(done);
    } catch {
      if (photo) await dropPhotos([photo]); // the next try writes it again
      setTrouble('save');
      setSaving(false);
    }
  }

  async function remove() {
    setAsking(undefined);
    setTrouble(undefined);
    setSaving(true); // Save would bring it back
    const { photos } = garden.plants.find((one) => one.id === plant!.id)!; // as they are now
    try {
      await changeGarden((now) => withoutPlant(now, plant!.id));
      void dropPhotos(photos);
      deleted!();
    } catch {
      setTrouble('save');
      setSaving(false);
    }
  }

  const words = looking ? text.recognise.title : picking && draft ? t.kind : plant ? t.edit : t.add;
  return (
    <Dialog className="sheet tall" label={words} onClose={cancel}>
      <header className="bar">
        <button type="button" className="btn bare" onClick={cancel}>
          {looking || (picking && draft) ? text.back : t.cancel}
        </button>
        <h2 className="name" ref={title} tabIndex={-1}>
          {words}
        </h2>
        {!picking && (
          <button type="button" className="btn save" disabled={saving || opening} onClick={save}>
            {t.save}
          </button>
        )}
      </header>
      <div ref={top} />
      {failed && <Alert words={t.notSaved} />}
      {looking ? (
        <Recognised
          photos={seen}
          add={(one) => setSeen([...seen, one])}
          pick={(found) => {
            keepSeen();
            pick(kindOf(found));
          }}
          none={keepSeen}
        />
      ) : picking ? (
        <>
          {!plant && <RecogniseButton add={(one) => setSeen([one])} />}
          {!draft && photo && (
            <div className="shown kept">
              <img className="tile" src={photo.small} alt={text.recognise.yours(1, 1)} />
              <p className="meta">{text.recognise.kept}</p>
            </div>
          )}
          <Picker pick={pick} />
        </>
      ) : (
        <Form
          draft={draft!}
          isNew={!plant}
          set={(part) => setDraft({ ...draft!, ...part })}
          spots={garden.spots}
          newSpot={newSpot}
          setNewSpot={setNewSpot}
          nameRef={name}
          nameMissing={trouble === 'name'}
          spotMissing={trouble === 'spot'}
          changeKind={() => setPicking(true)}
          today={today}
        >
          {!plant && (
            <div>
              <p className="field">{t.photo}</p>
              {photo ? (
                <div className="shown">
                  <img className="tile" src={photo.small} alt={text.care.photo(draft!.name)} />
                  <button type="button" className="btn quiet" onClick={() => setPhoto(undefined)}>
                    {t.removePhoto}
                  </button>
                </div>
              ) : (
                <PhotoInput
                  className="btn quiet"
                  today={today}
                  add={([one]) => setPhoto(one)}
                  failed={(failed) => setTrouble(failed ? 'photo' : undefined)}
                  opening={setOpening}
                >
                  <Camera aria-hidden />
                  {text.photo.add}
                </PhotoInput>
              )}
              {trouble === 'photo' && (
                <p className="wrong" role="alert">
                  {text.photo.unreadable.join('. ')}
                </p>
              )}
            </div>
          )}
        </Form>
      )}
      {plant && !picking && (
        <button type="button" className="btn danger" onClick={() => setAsking('delete')}>
          {t.remove}
        </button>
      )}
      {asking === 'discard' && <Confirm words={t.discard} act={close} close={() => setAsking(undefined)} />}
      {asking === 'delete' && <Confirm words={t.removeAsk(plant!.name)} act={remove} close={() => setAsking(undefined)} />}
    </Dialog>
  );
}

/** The library's search, but choosing a plant puts it in the form. */
function Picker({ pick }: { pick: (kind: Kind) => void }) {
  const [query, setQuery] = useState('');
  const [shown, setShown] = useState(STEP);
  const guides = findGuides(query);
  const names = findNames(query);
  const typed = query.trim();
  function search(words: string) {
    setQuery(words);
    setShown(STEP);
  }
  const byHand = (kind: Kind) => pick({ name: kind.name.charAt(0).toUpperCase() + kind.name.slice(1) });
  return (
    <>
      <SearchField query={query} search={search} focus />
      {guides.length > 0 || names.length > 0 ? (
        <>
          <div className="chips">
            <button type="button" className="chip" onClick={() => byHand({ name: typed })}>
              {t.byHand}
            </button>
          </div>
          {guides.length > 0 && (
            <>
              <h3 className="label">{text.library.guides}</h3>
              <GuideRows guides={guides} open={(guide) => pick(kindOf(guide))} />
            </>
          )}
          {names.length > 0 && (
            <>
              <h3 className="label">{text.library.names}</h3>
              <NameRows names={names} shown={shown} more={() => setShown(shown + STEP)} open={(name) => pick(kindOf(name))} />
            </>
          )}
        </>
      ) : (
        <Nothing query={typed} search={search} add={byHand} />
      )}
    </>
  );
}

interface FormProps {
  draft: Plant;
  /** It is being added now. */
  isNew: boolean;
  set: (part: Partial<Plant>) => void;
  spots: Spot[];
  newSpot?: SpotDraft;
  setNewSpot: (spot?: SpotDraft) => void;
  nameRef: Ref<HTMLInputElement>;
  nameMissing: boolean;
  spotMissing: boolean;
  changeKind: () => void;
  today: string;
  /** The photo of a new plant. */
  children: ReactNode;
}

const optionsOf = <T extends string>(all: readonly T[], words: Record<T, string>) => all.map((one) => [one, words[one]] as const);

function Form({ draft, isNew, set, spots, newSpot, setNewSpot, nameRef, nameMissing, spotMissing, changeKind, today, children }: FormProps) {
  const known = knownAs(draft);
  const collector = draft.cultivar || draft.gotOn || draft.seller || draft.price || draft.cuttings;
  const [open] = useState(!!collector);
  return (
    <div
      className="form"
      onKeyDown={(event) => {
        // "Done" on the keyboard puts it away. Saving halfway would be a surprise.
        if (event.key === 'Enter' && event.target instanceof HTMLInputElement) event.target.blur();
      }}
    >
      {draft.guide ? (
        <div className="shown">
          <PlantPicture plant={{ ...draft, photos: [] }} />
          <span className="main">
            <span className="name">{known && kindOf(known).name}</span>
            <i className="meta" lang="la">
              {draft.species}
            </i>
          </span>
          <button type="button" className="btn quiet" onClick={changeKind}>
            {t.change}
          </button>
        </div>
      ) : (
        <button type="button" className="btn quiet" onClick={changeKind}>
          {t.find}
        </button>
      )}

      <TextField ref={nameRef} label={t.name} value={draft.name} set={(name) => set({ name })} wrong={nameMissing ? t.nameMissing : undefined} />
      {!draft.guide && <TextField label={t.species} note={t.speciesHelp} value={draft.species} set={(species) => set({ species })} lang="la" />}

      <Choice label={t.have} options={optionsOf(STATUSES, text.plants.lists)} value={draft.status} change={(status) => status && set({ status })} />
      {draft.status === 'past' && (
        <>
          <Choice
            label={t.why}
            options={optionsOf(ENDS, t.ends)}
            value={draft.end?.why}
            change={(why) => why && set({ end: { on: today, cause: lossNow({ ...draft, status: 'home' }), ...draft.end, why } })}
          />
          {draft.end?.why === 'died' && (
            <Choice label={t.cause} options={optionsOf(LOSSES, text.troubles.losses)} value={draft.end.cause} change={(cause) => set({ end: { ...draft.end!, cause } })} optional />
          )}
          <DayField label={t.when} value={draft.end?.on ?? today} max={today} set={(on) => on && set({ end: { why: 'other', ...draft.end, on } })} />
        </>
      )}
      {draft.status === 'home' && (
        <>
          {spots.length > 0 && (
            <Choice
              label={t.spot}
              options={[...spots.toSorted((a, b) => a.name.localeCompare(b.name, 'en')).map((spot) => [spot.id, spot.name] as const), ['new', t.newSpot]]}
              value={newSpot ? 'new' : draft.spot}
              change={(id) => {
                setNewSpot(id === 'new' ? NO_SPOT : undefined);
                set({ spot: id === 'new' ? undefined : id });
              }}
              optional
            />
          )}
          {newSpot && (
            <div className="form" data-spot>
              <SpotFields label={spots.length ? t.spotName : t.spot} spot={newSpot} change={setNewSpot} taken={spots} wrong={spotMissing && !newSpot.name.trim() ? t.spotMissing.join('. ') : undefined} />
            </div>
          )}
          <Choice label={t.potSize} options={optionsOf(POT_SIZES, t.sizes)} value={draft.potSize} change={(potSize) => set({ potSize })} optional />
          <Choice label={t.material} options={optionsOf(MATERIALS, t.materials)} value={draft.material} change={(material) => set({ material })} optional />
        </>
      )}
      {children}
      {draft.status === 'home' && isNew && (
        <Choice label={t.isNew} options={t.isNewYes} value={draft.gotOn === today ? 'new' : undefined} change={(one) => set({ gotOn: one && today })} optional />
      )}

      <label className="field">
        {t.notes}
        <textarea className="input" value={draft.notes ?? ''} maxLength={4000} onChange={(event) => set({ notes: event.target.value })} />
      </label>

      <details className="card fold" open={open}>
        <summary>
          <span className="name">{t.collector}</span>
          <ChevronDown className="chev" aria-hidden />
        </summary>
        <div className="form">
          <TextField label={t.cultivar} note={t.cultivarHelp} value={draft.cultivar} set={(cultivar) => set({ cultivar })} />
          <DayField label={t.gotOn} value={draft.gotOn} max={today} set={(gotOn) => set({ gotOn })} />
          <TextField label={t.seller} value={draft.seller} set={(seller) => set({ seller })} />
          <TextField label={t.price} value={draft.price} set={(price) => set({ price })} />
          <TextField
            label={t.cuttings}
            value={draft.cuttings ? String(draft.cuttings) : ''}
            set={(typed) => set({ cuttings: Number(typed.replace(/\D/g, '').slice(0, 4)) || undefined })}
            inputMode="numeric"
          />
        </div>
      </details>
    </div>
  );
}
