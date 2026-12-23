import { coverOf, type Plant } from '../engine/plants.ts';
import { text } from '../text/en.ts';
import type { CardPlant } from '../ui/card.ts';

/** All that a card may show. Never where a plant stands, what it cost, who sold it, or your notes. */
export const onCard = (plant: Plant): CardPlant => ({
  name: plant.name,
  species: plant.species,
  cultivar: plant.cultivar && text.myPlant.cultivar(plant.cultivar),
  photo: coverOf(plant)?.id,
});
