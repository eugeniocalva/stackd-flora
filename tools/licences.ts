// The licence texts of everything in the app that others wrote. Their licences ask that the text comes with it.
import { readdirSync, readFileSync } from 'node:fs';

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8').replaceAll('\r\n', '\n').trim();
interface Package {
  license: string;
  dependencies?: Record<string, string>;
}

/** Taken from the packages themselves, so a new one cannot be forgotten: without a licence the app is not built. */
export function licences(): string {
  const apache = read('tools/licences/Apache-2.0.txt');
  const mit = read('node_modules/@capacitor/core/LICENSE');
  const found = new Map([
    [read('tools/licences/OFL-1.1.txt'), ['The fonts Inter and Manrope']],
    [apache, ['Apache Cordova, in @capacitor/ios']],
    [mit.replace(/^Copyright.*$/m, 'Copyright (c) 2025 Ionic'), ['ion-ios-filesystem, in @capacitor/filesystem']],
  ]);
  const done = new Set(['stackd-flora-native']); // our own
  const add = (name: string) => {
    if (done.has(name)) return;
    done.add(name);
    const folder = `node_modules/${name}/`;
    const about = JSON.parse(read(`${folder}package.json`)) as Package;
    const file = readdirSync(new URL(`../${folder}`, import.meta.url)).find((one) => /^licen[cs]e/i.test(one));
    if (!file && about.license !== 'Apache-2.0') throw new Error(`${name} comes without the text of its licence, ${about.license}`);
    const words = file ? read(folder + file) : apache;
    found.set(words, [...(found.get(words) ?? []), name]);
    Object.keys(about.dependencies ?? {}).forEach(add);
  };
  Object.keys((JSON.parse(read('package.json')) as Package).dependencies!).forEach(add);
  return [...found]
    .map(([words, names]) => `${names.join('\n')}\n\n${words}`)
    .join(`\n\n${'—'.repeat(12)}\n\n`)
    .replace(/^-{9,}\n/gm, '')
    .replace(/^(?!Copyright)(.{50,})\n(?=\S)/gm, '$1 '); // broken for a wide screen, which looks ragged on a phone
}
