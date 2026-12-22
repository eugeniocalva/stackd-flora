// A household with something to check on 22 December 2026.
import type { Page } from '@playwright/test';
import type { Check, Garden, Plant } from '../../src/engine/plants.ts';
import { openWith, saved } from './phone.ts';

const plant = (name: string, more: Partial<Plant>): Plant => ({ id: name.toLowerCase().replace(/\W/g, ''), name, status: 'home', photos: [], ...more });
const checks = (story: string): Check[] => story.split(', ').map((part, i) => ({ id: `c${i}`, found: part.split(' ')[0] as Check['found'], on: `2026-${part.split(' ')[1]}` }));

export const HOME: Garden = {
  spots: [
    { id: 'living', name: 'Living room', outdoors: false },
    { id: 'bath', name: 'Bathroom', outdoors: false },
    { id: 'balcony', name: 'Balcony', outdoors: true },
  ],
  plants: [
    plant('Monstera', { species: 'Monstera deliciosa', guide: 'monstera-deliciosa', spot: 'living', potSize: 'medium', material: 'terracotta', checks: checks('dry 11-20, dry 12-01, moist 12-10, dry 12-12') }),
    plant('Rattlesnake plant', { species: 'Goeppertia insignis', spot: 'bath', potSize: 'medium', material: 'plastic', checks: checks('dry 12-15') }),
    plant('Snake plant', { species: 'Dracaena trifasciata', guide: 'dracaena-trifasciata', spot: 'living', potSize: 'medium', material: 'plastic', checks: checks('dry 12-04') }),
    plant('Olive', { species: 'Olea europaea', spot: 'balcony', potSize: 'huge', material: 'selfWatering' }),
    plant('Bob', { checks: checks('dry 12-20') }),
    plant('Hoya', { species: 'Hoya kerrii', status: 'wishlist' }),
  ],
};
export async function openHome(page: Page, garden = HOME, now = '2026-12-22T12:40:00') {
  await page.clock.install({ time: new Date(now) });
  await openWith(page, [saved(garden)]);
}
