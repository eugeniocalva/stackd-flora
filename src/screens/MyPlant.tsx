import { BookOpen, ChevronRight, Droplet, ImageOff, ImagePlus, PawPrint, Pencil, Thermometer } from 'lucide-react';
import { useState } from 'react';
import { bandOf, fitOf } from '../engine/light.ts';
import { changePlant, dayOf, newestFirst, type Day, type Garden, type Photo, type Plant, type Spot } from '../engine/plants.ts';
import { lossNow } from '../engine/rescue.ts';
import { careOf, knownAs } from '../library/library.ts';
import type { Name } from '../library/search.ts';
import type { Care, Guide } from '../library/types.ts';
import { changeGarden } from '../store/garden.ts';
import { dayMeasured, latitudeHere, lightIn } from '../store/light.ts';
import { dropPhotos, keepPhotos, usePhoto, type NewPhoto } from '../store/photos.ts';
import { text } from '../text/en.ts';
import { Alert } from '../ui/Alert.tsx';
import { LightScale } from '../ui/LightScale.tsx';
import { PhotoInput } from '../ui/PhotoInput.tsx';
import { PlantPicture } from '../ui/PlantPicture.tsx';
import { useToday } from '../ui/useToday.ts';
import { CardSheet } from './CardSheet.tsx';
import { onCard } from './onCard.ts';
import { Page } from './Page.tsx';
import { History, NextCheck } from './NextCheck.tsx';
import { PhotoSheet } from './PhotoSheet.tsx';
import { Health } from './Rescue.tsx';
import { Fact, petsOfGenus, petsTone } from './PlantPage.tsx';
import { FitMark } from './SpotPage.tsx';
import { PlantSheet } from './PlantSheet.tsx';
import { idOf } from './Results.tsx';

const t = text.myPlant;

interface Props {
  garden: Garden;
  plant: Plant;
  back: () => void;
  open: (page: Guide | Name | { spot: string } | { unwell: string }) => void;
}

/** Everything about one of your plants. */
export function MyPlant({ garden, plant, back, open }: Props) {
  const today = dayOf(useToday());
  const [editing, setEditing] = useState<Plant>();
  const [sharing, setSharing] = useState(false);
  const [viewing, setViewing] = useState<string>();
  const [trouble, setTrouble] = useState<readonly [string, string]>();
  const spot = garden.spots.find((one) => one.id === plant.spot);
  const photos = newestFirst(plant.photos);
  const viewed = photos.find((photo) => photo.id === viewing);

  async function order() {
    setTrouble(undefined);
    await changeGarden((now) => changePlant(now, plant.id, (one) => ({ ...one, status: 'ordered' }))).catch(() => setTrouble(text.form.notSaved));
  }
  async function addPhotos(added: NewPhoto[]) {
    try {
      const kept = await keepPhotos(added);
      await changeGarden((now) => changePlant(now, plant.id, (one) => ({ ...one, photos: [...one.photos, ...kept] })));
    } catch {
      void dropPhotos(added);
      setTrouble(text.form.notSaved);
    }
  }
  /** Coming home it needs a spot and a pot, and leaving it needs a reason, so both open the form. */
  const home = () => {
    const isBack = plant.status === 'past' && plant.end?.on !== today; // not when "I no longer have it" was a mistake
    setEditing({ ...plant, status: 'home', gotOn: isBack ? today : (plant.gotOn ?? today) });
  };

  const species = plant.species === plant.name ? undefined : plant.species;
  const facts = t.collectorFacts(plant);
  return (
    <Page
      title={plant.name}
      back={back}
      action={
        <button type="button" className="round" aria-label={t.edit} onClick={() => setEditing(plant)}>
          <Pencil aria-hidden />
        </button>
      }
      picture={<PlantPicture plant={plant} large />}
    >
      {(species || plant.cultivar) && (
        <p className="sub">
          {species && <i lang="la">{species}</i>} {plant.cultivar && t.cultivar(plant.cultivar)}
        </p>
      )}
      <ul className="chips">
        {plant.status !== 'home' && <li className="chip">{t.standing(plant)}</li>}
        {spot && <li className="chip">{t.spot(spot)}</li>}
        {(plant.potSize || plant.material) && <li className="chip">{t.pot(plant)}</li>}
      </ul>
      {trouble && <Alert words={trouble} />}
      {plant.status === 'wishlist' && (
        <div className="pair">
          <button type="button" className="btn primary" onClick={home}>
            {t.have}
          </button>
          <button type="button" className="btn quiet" onClick={order}>
            {t.ordered}
          </button>
        </div>
      )}
      {plant.status === 'ordered' && (
        <button type="button" className="btn primary first" onClick={home}>
          {t.arrived}
        </button>
      )}

      {plant.status === 'home' && <NextCheck garden={garden} plant={plant} today={today} />}
      <Health
        plant={plant}
        today={today}
        check={() => open({ unwell: plant.id })}
        died={() => setEditing({ ...plant, status: 'past', end: { why: 'died', on: today, cause: lossNow(plant) } })}
      />

      <h2 className="label">{t.photos}</h2>
      <ul className="strip">
        <li>
          <PhotoInput className="shot new" today={today} multiple add={addPhotos} failed={(failed) => setTrouble(failed ? text.photo.unreadable : undefined)}>
            <ImagePlus aria-hidden />
            {t.addPhoto}
          </PhotoInput>
        </li>
        {photos.map((photo) => (
          <li key={photo.id}>
            <Shot plant={plant} photo={photo} open={() => setViewing(photo.id)} />
          </li>
        ))}
      </ul>

      <CareOf plant={plant} spot={plant.status === 'home' ? spot : undefined} today={today} open={open} choose={() => setEditing(plant)} />
      <History plant={plant} today={today} />

      {plant.notes && (
        <>
          <h2 className="label">{t.notes}</h2>
          <p className="card written">{plant.notes}</p>
        </>
      )}
      {facts.length > 0 && (
        <>
          <h2 className="label">{t.collector}</h2>
          <dl className="card facts">
            {facts.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </>
      )}
      <button type="button" className="btn quiet first" onClick={() => setSharing(true)}>
        {text.card.sharePlant}
      </button>
      {plant.status === 'home' && (
        <button type="button" className="btn bare first" onClick={() => setEditing({ ...plant, status: 'past' })}>
          {t.gone}
        </button>
      )}
      {plant.status === 'past' && (
        <button type="button" className="btn quiet first" onClick={home}>
          {t.again}
        </button>
      )}

      {editing && <PlantSheet garden={garden} plant={editing} saved={() => setEditing(undefined)} deleted={back} close={() => setEditing(undefined)} />}
      {sharing && (
        <CardSheet
          card={{ kind: 'plant', plant: onCard(plant), line: plant.status === 'home' && plant.gotOn ? text.card.since(plant.gotOn) : undefined, by: text.card.by }}
          about={text.card.of(plant.name)}
          close={() => setSharing(false)}
        />
      )}
      {viewed && <PhotoSheet plant={plant} photo={viewed} close={() => setViewing(undefined)} />}
    </Page>
  );
}

function Shot({ plant, photo, open }: { plant: Plant; photo: Photo; open: () => void }) {
  const src = usePhoto(`${photo.id}-small`);
  return (
    <button type="button" className="shot" onClick={open}>
      {src === '' ? (
        <span className="gone" role="img" aria-label={`${text.photo.of(plant.name, photo.on)}. ${text.photo.gone}`}>
          <ImageOff aria-hidden />
          {text.photo.goneShort}
        </span>
      ) : (
        <img src={src} alt={text.photo.of(plant.name, photo.on)} decoding="async" />
      )}
      <span className="meta" aria-hidden>
        {text.photo.day(photo.on)}
      </span>
    </button>
  );
}

/** The few things to know at a glance. The rest is in the guide. */
function CareOf({ plant, spot, today, open, choose }: Pick<Props, 'plant' | 'open'> & { spot?: Spot; today: Day; choose: () => void }) {
  const known = knownAs(plant);
  const care = careOf(plant);
  const light = <LightOf care={care} spot={spot} today={today} open={open} />;
  if (!known || !care) {
    return (
      <>
        {light}
        <h2 className="label">{t.care}</h2>
        <section className="card">
          <p className="name">{t.noCare}</p>
          <p className="meta">{t.noCareMore}</p>
          <button type="button" className="btn quiet first" onClick={choose}>
            {t.choose}
          </button>
        </section>
      </>
    );
  }
  const byGenus = 'genus' in known;
  const [pets, petsMore] = byGenus ? petsOfGenus(care) : text.care.pets[care.pets];
  return (
    <>
      {light}
      <h2 className="label">{t.care}</h2>
      <ul className="card rows">
        <Fact icon={Droplet} tone="water" title={text.care.water} more={text.care.waterWhen[care.water]} />
        <Fact icon={Thermometer} title={text.care.lowest} more={text.care.lowestAbove(care.lowest)} />
        <Fact icon={PawPrint} tone={petsTone(care)} title={pets} more={petsMore} />
        <li>
          <button type="button" className="row" data-opens={idOf(known)} onClick={() => open(known)}>
            <span className="tile plain">
              <BookOpen aria-hidden />
            </span>
            <span className="main">
              <span className="name">{t.guide}</span>
              <span className="meta">{byGenus ? text.care.byGenus : known.common}</span>
            </span>
            <ChevronRight className="chev" aria-hidden />
          </button>
        </li>
      </ul>
    </>
  );
}

/** The light it wants, and the light it has once its spot is measured. */
function LightOf({ care, spot, today, open }: { care?: Care; spot?: Spot; today: Day; open: Props['open'] }) {
  const { reading, old } = lightIn(spot, today);
  if (!care && !spot) return null;
  const lux = old ? undefined : reading?.lux;
  return (
    <>
      <h2 className="label">{text.care.light}</h2>
      <section className="card">
        {lux && (
          <>
            <div className="split">
              <p className="big">{text.light.estimate(lux)}</p>
              {care && <FitMark fit={fitOf(care, bandOf(lux))} />}
            </div>
            <p className="meta">{t.lightHere(lux, spot!.name)}</p>
          </>
        )}
        {(care || lux) && <LightScale lux={lux} care={care} />}
        {care && <p className="note">{text.care.lightBest(care)}</p>}
        {old && <p className="note">{t.lightOld(dayMeasured(reading!), today, latitudeHere())}</p>}
        {spot && (
          <button type="button" className={`btn quiet${care || lux ? ' first' : ''}`} data-opens={spot.id} onClick={() => open({ spot: spot.id })}>
            {lux ? t.seeLight : t.measure}
          </button>
        )}
      </section>
    </>
  );
}
