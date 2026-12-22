import { useState } from 'react';
import { coverOf, type Plant } from '../engine/plants.ts';
import { ownGuide } from '../library/library.ts';
import { photoOf, smallPhotoOf } from '../library/photos.ts';
import { usePhoto } from '../store/photos.ts';
import { text } from '../text/en.ts';
import { Calathea } from './Empty.tsx';

/** A drawing where a photo would be. */
export const NoPhoto = ({ small }: { small?: boolean }) => (
  <span className={`${small ? 'tile' : 'hero'} drawn`}>
    <Calathea />
  </span>
);

/** Your own photo of a plant, else the one of its guide, else a drawing. `large` is for the top of its page. */
export function PlantPicture({ plant, large = false }: { plant: Pick<Plant, 'name' | 'photos' | 'cover' | 'guide' | 'species'>; large?: boolean }) {
  const cover = coverOf(plant);
  const own = usePhoto(cover && (large ? cover.id : `${cover.id}-small`));
  const [broken, setBroken] = useState<string>();
  const className = large ? 'hero' : 'tile';

  if (cover && own === undefined) return <span className={className} />;
  const guide = ownGuide(plant);
  const src = own && own !== broken ? own : guide && (large ? photoOf : smallPhotoOf)(guide.id);
  if (!src) return <NoPhoto small={!large} />;
  // In a list the plant's name is right beside it.
  return <img className={className} src={src} alt={large ? text.care.photo(plant.name) : ''} decoding="async" onError={() => setBroken(src)} />;
}
