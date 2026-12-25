import { Bug, ChevronDown, Droplet, Droplets, FlaskConical, PawPrint, Plus, Shovel, Thermometer, type LucideIcon } from 'lucide-react';
import type { Kind } from '../engine/plants.ts';
import { careOfGenus, kindOf, relatives } from '../library/library.ts';
import { CREDITS, photoOf } from '../library/photos.ts';
import { hasCare } from '../library/recognise.ts';
import type { Name } from '../library/search.ts';
import { SOURCES, sourcesOf, sourceUrl } from '../library/sources.ts';
import type { Care, Guide, Pets } from '../library/types.ts';
import { text } from '../text/en.ts';
import { LightScale } from '../ui/LightScale.tsx';
import { NoPhoto } from '../ui/PlantPicture.tsx';
import { OutLink, Page } from './Page.tsx';
import { GuideRows } from './Results.tsx';

const t = text.care;

/** Opened from one of your own plants, there is nothing to add. */
export function GuidePage({ guide, back, add }: { guide: Guide; back: () => void; add?: (kind: Kind) => void }) {
  const [title, more] = t.pets[guide.pets];
  return (
    <Page title={guide.common} back={back} picture={<img className="hero" src={photoOf(guide.id)} alt={t.photo(guide.common)} />}>
      <p className="sub">
        <i lang="la">{guide.name}</i>
      </p>
      <ul className="chips">
        <li className="chip">{t.effort[guide.effort]}</li>
        {guide.outdoors && <li className="chip">{t.outdoors}</li>}
      </ul>
      {add && <AddButton add={() => add(kindOf(guide))} />}
      <p className="about">{guide.about}</p>
      {guide.also.length > 0 && <p className="note">{t.also(guide.also)}</p>}
      <CareCards care={guide} pets={[title, guide.petsNote, more]} />
      <Sources care={guide} page={guide.page ?? guide.id} name={guide.common} photo={CREDITS[guide.id]} />
    </Page>
  );
}

/** What we say about pets when we only know the genus. */
export const petsOfGenus = ({ pets }: Care) => (t.petsOfGenus as Partial<Record<Pets, [string, string]>>)[pets] ?? t.pets[pets];

/** A plant we only know by name, with the care of its genus. */
export function NamePage({ plant, back, open, add }: { plant: Name; back: () => void; open: (guide: Guide) => void; add?: (kind: Kind) => void }) {
  const scientific = <i lang="la">{plant.name}</i>;
  if (!hasCare(plant.genus)) {
    // Only a photo leads here: the search holds no such plants.
    return (
      <Page title={plant.common ?? scientific} back={back} picture={<NoPhoto />}>
        {plant.common && <p className="sub">{scientific}</p>}
        <p className="about">{text.recognise.noCareMore}</p>
        {add && <AddButton add={() => add(kindOf(plant))} />}
      </Page>
    );
  }
  const { care, like } = careOfGenus(plant.genus);
  const [title, more] = petsOfGenus(care);
  const guides = relatives(plant.genus);
  return (
    <Page
      title={plant.common ?? scientific}
      back={back}
      picture={<NoPhoto />}
    >
      {plant.common && <p className="sub">{scientific}</p>}
      <ul className="chips">
        <li className="chip">{t.byGenus}</li>
      </ul>
      {add && <AddButton add={() => add(kindOf(plant))} />}
      <p className="about">{t.byGenusMore(plant.genus, like)}</p>
      <CareCards care={care} pets={[title, like?.petsNote, more]} />
      <Sources care={care} page={care.page} name={plant.name} />
      {guides.length > 0 && (
        <>
          <h2 className="label">{t.relatives}</h2>
          <GuideRows guides={guides} open={open} />
        </>
      )}
    </Page>
  );
}

const AddButton = ({ add }: { add: () => void }) => (
  <button type="button" className="btn primary first" onClick={add}>
    <Plus aria-hidden />
    {t.add}
  </button>
);

function CareCards({ care, pets: [title, ...why] }: { care: Care & Partial<Guide>; pets: [string, ...(string | undefined)[]] }) {
  return (
    <>
      <section className="card first">
        <h2 className="name">{t.light}</h2>
        <LightScale care={care} />
        <p className="note">{t.lightBest(care)}</p>
      </section>
      <ul className="card rows">
        <Fact icon={PawPrint} tone={petsTone(care)} title={title} more={why.filter(Boolean).join(' ')} />
        <Fact icon={Droplet} tone="water" title={t.water} more={t.waterWhen[care.water]} />
        {care.humidity && <Fact icon={Droplets} tone="water" title={t.humidity} more={t.humidityNeeds[care.humidity]} />}
        <Fact icon={Thermometer} title={t.lowest} more={t.lowestAbove(care.lowest)} />
        {care.soil && <Fact icon={Shovel} title={t.soil} more={t.soilKind[care.soil]} />}
        {care.feed && <Fact icon={FlaskConical} title={t.feed} more={t.feedWhen[care.feed]} />}
        {!!care.watch?.length && <Fact icon={Bug} title={t.watch} more={t.watchFor(care.watch)} />}
      </ul>
    </>
  );
}

export const petsTone = ({ pets }: Care) => (pets === 'safe' ? undefined : pets === 'unknown' ? 'plain' : 'alert');

export function Fact({ icon: Icon, tone = '', title, more }: { icon: LucideIcon; tone?: string; title: string; more: string }) {
  return (
    <li className="row">
      <span className={`tile ${tone}`}>
        <Icon aria-hidden />
      </span>
      <span className="main">
        <span className="name">{title}</span>
        <span className="meta">{more}</span>
      </span>
    </li>
  );
}

/** Finance's public address: Flora has none of its own yet. */
const MAIL = 'hi@stackdplatform.com';

/** Only a full guide has a photo, and our own word for how easy the plant is. */
function Sources({ care, page, name, photo }: { care: Care; page?: string; name: string; photo?: (typeof CREDITS)[string] }) {
  return (
    <>
      <details className="card fold">
        <summary>
          <span className="name">{t.sources}</span>
          <ChevronDown className="chev" aria-hidden />
        </summary>
        <ul className="links">
          {sourcesOf(care.from).map(([id, facts]) => (
            <OutLink key={id} href={sourceUrl(id, page)} name={SOURCES[id][0]} more={t.backs(facts)} />
          ))}
          {photo && <OutLink href={photo.page} name={t.photoCredit} more={`${photo.by}, ${photo.licence}`} />}
        </ul>
        {photo && <p className="note">{t.judgement}</p>}
      </details>
      <a className="btn quiet" href={`mailto:${MAIL}?subject=${encodeURIComponent(t.mistakeAbout(name))}`}>
        {t.mistake}
      </a>
    </>
  );
}
