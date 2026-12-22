// Prints the id of the first iPhone in `xcrun simctl list devices available -j`.
import { readFileSync } from 'node:fs';

const { devices } = JSON.parse(readFileSync(0, 'utf8'));
const iphone = Object.entries(devices)
  .filter(([system]) => system.includes('iOS'))
  .flatMap(([, list]) => list)
  .find(({ name }) => name.startsWith('iPhone'));
process.stdout.write(iphone?.udid ?? '');
