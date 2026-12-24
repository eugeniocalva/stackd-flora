import { describe, expect, test } from 'vitest';
import { BackupError, firstLine, lastLine, photoLine, readFirst, readNext, type Backup } from './backup.ts';
import type { Plant } from './plants.ts';

/** A plant with every field there is, so a new field that the backup forgets shows up here. */
const full: Required<Plant> = {
  id: 'a1', name: 'Zoë’s “Monstera” 🌿', species: 'Monstera deliciosa', guide: 'monstera-deliciosa', status: 'home', spot: 's1', potSize: 'medium', material: 'terracotta',
  photos: [{ id: 'p1', on: '2026-12-01' }], cover: 'p1', notes: 'Line one\nline two',
  checks: [{ id: 'c1', on: '2026-12-02', found: 'dry', weathered: true }, { id: 'c2', on: '2026-12-09', found: 'moist' }],
  movedOn: '2026-11-30', coldOk: 5, fine: ['2026-12-03'],
  rescues: [{ id: 'r1', cause: 'mites', on: '2026-12-05', done: ['rinse'], looks: [{ on: '2026-12-15', how: 'better' }], end: { on: '2026-12-20', how: 'recovered' } }],
  cultivar: 'Thai Constellation', gotOn: '2026-11-01', seller: 'Market', price: '€ 20', cuttings: 2, end: { why: 'died', on: '2026-12-21', cause: 'wet' },
};
const backup: Backup = {
  on: '2026-12-23',
  garden: { plants: [full, { id: 'b2', name: 'Bob', status: 'wishlist', photos: [] }], spots: [{ id: 's1', name: 'Hall', outdoors: true, rain: false, since: '2026-12-10', readings: [{ id: 'm1', at: '2026-12-01T10:00:00.000Z', lux: 820 }] }] },
  log: [{ at: '2026-12-01T10:00:00.000Z', spot: 'Hall', meter: 800, lux: 820, spread: 0.1, steady: true, model: 'iPhone17,1', aperture: 1.9, exposure: 0.01, iso: 50, offset: 0, brightness: 3 }],
};
const fault = (act: () => unknown) => {
  try {
    act();
  } catch (error) {
    return error instanceof BackupError ? error.fault : error;
  }
};
/** The first line, with one thing changed. */
const changed = (change: (head: any) => void) => {
  const head = JSON.parse(firstLine(backup));
  change(head);
  return fault(() => readFirst(JSON.stringify(head)));
};

test('gives back every field as it was', () => {
  expect(readFirst(firstLine(backup))).toEqual(backup);
  const photo = { id: 'p1', large: '/9j/4AAQ', small: '/9j/4AA=' };
  expect(readNext(photoLine(photo))).toEqual(photo);
  expect(readNext(lastLine(1))).toEqual({ end: 1 });
});

test('one name that is too long, or a number that is none, does not stop the backup', () => {
  const [plant] = backup.garden.plants;
  const odd: Backup = { ...backup, garden: { ...backup.garden, plants: [{ ...plant, name: 'x'.repeat(5_000) }] }, log: [{ ...backup.log[0], lux: Infinity }, ...backup.log] };
  const back = readFirst(firstLine(odd));
  expect([back.garden.plants[0].name.length, back.log]).toEqual([500, backup.log]);
});

test('tells another file, a newer one and a damaged one apart', () => {
  expect(fault(() => readFirst('PK\u0003\u0004'))).toBe('other');
  expect(fault(() => readFirst('{"app":"another"}'))).toBe('other');
  expect(changed((head) => (head.format = 2))).toBe('newer');
  expect(fault(() => readFirst(firstLine(backup).slice(0, -20)))).toBe('broken');
  expect(changed((head) => delete head.garden.plants)).toBe('broken');
});

describe('trusts nothing in the file', () => {
  test.each(['../garden/garden-0', 'a/b', '', '.', 'x'.repeat(65), 5, null])('refuses %j as the name of a photo', (id) => {
    expect(changed((head) => (head.garden.plants[0].photos[0].id = id))).toBe('broken');
    expect(fault(() => readNext(JSON.stringify({ id, large: '/9j/4AAQ', small: '/9j/4AAQ' })))).toBe('broken');
  });
  test.each([
    ['status', 'alive'], ['name', { toString: 'x' }], ['checks', 'none'], ['checks', [{ id: 'c', on: 'yesterday', found: 'dry' }]], ['checks', [{ id: 'c', on: '2026-02-31', found: 'dry' }]],
    ['rescues', [{ id: 'r', cause: 'toString', on: '2026-12-01' }]], ['coldOk', '5'], ['notes', 'x'.repeat(20_001)], ['photos', undefined],
  ])('refuses %s %j', (field, value) => expect(changed((head) => (head.garden.plants[0][field] = value))).toBe('broken'));
  test('refuses the same plant or photo twice', () => {
    expect(changed((head) => (head.garden.plants[1].id = 'a1'))).toBe('broken');
    expect(changed((head) => (head.garden.plants[1].photos = [{ id: 'p1', on: '2026-12-01' }]))).toBe('broken');
  });
  test('refuses a picture that is none', () => {
    for (const large of ['<svg onload=alert(1)>', 'data:image/jpeg;base64,/9j/4AAQ', '', 'iVBORw0KGgo=']) expect(fault(() => readNext(JSON.stringify({ id: 'p', large, small: '/9j/4AAQ' })))).toBe('broken');
  });
  test('leaves out what it does not know', () => {
    const head = JSON.parse(firstLine(backup));
    head.garden.plants[0].surprise = 'x';
    head.garden.plants[0].__proto__ = { status: 'past' };
    expect(readFirst(JSON.stringify(head))).toEqual(backup);
  });
});
