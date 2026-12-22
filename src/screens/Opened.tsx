import type { Garden } from '../engine/plants.ts';
import type { Name } from '../library/search.ts';
import type { Guide } from '../library/types.ts';
import { retryGarden } from '../store/garden.ts';
import type { LoadFault } from '../store/saving.ts';
import { text } from '../text/en.ts';
import { Alert } from '../ui/Alert.tsx';
import { walk, type Trail } from '../ui/trail.ts';
import { MyPlant } from './MyPlant.tsx';
import { GuidePage, NamePage } from './PlantPage.tsx';
import { idOf } from './Results.tsx';

/** One of your plants by its id, or a page of the library opened from it. */
export type Opened = string | Guide | Name;

export const walkPlants = (trail: Trail<Opened>, change: (trail: Trail<Opened>) => void) =>
  walk<Opened>(trail, change, (page) => (typeof page === 'string' ? page : idOf(page)));

/** The page on top of a list of your plants, or nothing when the list itself is open. */
export function openedPage(garden: Garden, trail: Trail<Opened>, { open, back }: ReturnType<typeof walkPlants>) {
  const page = trail.at(-1)?.page;
  if (page && typeof page !== 'string') {
    return 'genus' in page ? <NamePage key={page.name} plant={page} back={back} open={open} /> : <GuidePage key={page.id} guide={page} back={back} />;
  }
  const plant = garden.plants.find((one) => one.id === page);
  return plant && <MyPlant key={plant.id} garden={garden} plant={plant} back={back} open={open} />;
}

/** The plants are there, but Flora cannot read them. */
export const CannotOpen = ({ fault }: { fault: LoadFault }) => (
  <Alert words={text.plants.cannotOpen[fault]}>
    <button type="button" className="btn quiet first" onClick={retryGarden}>
      {text.plants.retry}
    </button>
  </Alert>
);
