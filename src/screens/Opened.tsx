import type { Garden } from '../engine/plants.ts';
import type { Name } from '../library/search.ts';
import type { Guide } from '../library/types.ts';
import { retryGarden } from '../store/garden.ts';
import type { LoadFault } from '../store/saving.ts';
import { text } from '../text/en.ts';
import { Alert } from '../ui/Alert.tsx';
import { walk, type Trail } from '../ui/trail.ts';
import { BackupPage, RestoreLost } from './Backup.tsx';
import { Compare } from './Compare.tsx';
import { MyPlant } from './MyPlant.tsx';
import { GuidePage, NamePage } from './PlantPage.tsx';
import { idOf } from './Results.tsx';
import { SpotPage } from './SpotPage.tsx';
import { Unwell } from './Unwell.tsx';
import { WeatherPage } from './Weather.tsx';

/** One of your plants by its id, a spot, a page of the library, the comparison with a lux meter, the weather, the symptom check of a plant, or the backup. */
export type Opened = string | Guide | Name | { spot: string } | { compare: true } | { weather: true } | { unwell: string } | { backup: true };

export const walkPlants = (trail: Trail<Opened>, change: (trail: Trail<Opened>) => void) =>
  walk<Opened>(trail, change, (page) => (typeof page === 'string' ? page : 'spot' in page ? page.spot : 'compare' in page ? 'compare' : 'weather' in page ? 'weather' : 'unwell' in page ? 'unwell' : 'backup' in page ? 'backup' : idOf(page)));

/** The page on top of a list, or nothing when the list itself is open. */
export function openedPage(garden: Garden, trail: Trail<Opened>, { open, back }: ReturnType<typeof walkPlants>) {
  const page = trail.at(-1)?.page;
  if (page && typeof page !== 'string') {
    if ('compare' in page) return <Compare spots={garden.spots} back={back} />;
    if ('weather' in page) return <WeatherPage garden={garden} back={back} />;
    if ('backup' in page) return <BackupPage garden={garden} back={back} />;
    if ('unwell' in page) {
      const plant = garden.plants.find((one) => one.id === page.unwell);
      return plant && <Unwell garden={garden} plant={plant} back={back} />;
    }
    if ('spot' in page) {
      const spot = garden.spots.find((one) => one.id === page.spot);
      return spot && <SpotPage key={spot.id} garden={garden} spot={spot} back={back} open={open} />;
    }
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
    {fault === 'unreadable' && <RestoreLost />}
  </Alert>
);
