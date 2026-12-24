import { describe, expect, test } from 'vitest';
import { addDays, EMPTY, tidy, withPlant, type Garden, type Plant } from './plants.ts';
import { doing, endRescue, isMending, isStuck, noteFine, noteLook, pattern, reopenRescue, rescueOf, settling, startRescue, tickStep, visitOf } from './rescue.ts';

const TODAY = '2026-12-23';
const plant = (more: Partial<Plant> = {}): Plant => ({ id: 'a', name: 'Monstera', status: 'home', photos: [], ...more });
const garden = (one: Plant): Garden => ({ ...EMPTY, plants: [one] });
const only = ({ plants }: Garden) => plants[0];

describe('settling in', () => {
  /** Days at home, and the days it looked fine, counted from the day it came. */
  const stage = (days: number, ...fine: number[]) => {
    const gotOn = addDays(TODAY, -days);
    const found = settling(plant({ gotOn, fine: fine.map((day) => addDays(gotOn, day)) }), TODAY);
    return found && [found.stage, found.on <= TODAY];
  };
  test('looks on days 3, 7, 14 and 30', () => {
    expect([0, 2, 3, 6, 7].map((days) => stage(days))).toEqual([[3, false], [3, false], [3, true], [3, true], [7, true]]);
    expect([stage(4, 3), stage(7, 3), stage(14, 3, 7), stage(29, 3, 7, 15), stage(30, 3, 7, 15), stage(31, 3, 7, 15, 30)]).toEqual([[7, false], [7, true], [14, true], [30, false], [30, true], undefined]);
  });
  test('asks once for the looks you missed, and not for ever', () => {
    expect([stage(20), stage(20, 16), stage(45), stage(46)]).toEqual([[14, true], [30, false], [30, true], undefined]);
  });
  test('starts again when it moves, and only for plants at home', () => {
    const gotOn = addDays(TODAY, -100);
    expect(settling(plant({ gotOn, movedOn: addDays(TODAY, -3) }), TODAY)).toEqual({ since: addDays(TODAY, -3), moved: true, stage: 3, on: TODAY });
    expect(settling(plant({ gotOn: TODAY, movedOn: TODAY }), TODAY)?.moved).toBe(false);
    expect(settling(plant(), TODAY)).toBeUndefined();
    expect(settling(plant({ gotOn: addDays(TODAY, -3), status: 'past' }), TODAY)).toBeUndefined();
  });
});

describe('a rescue plan', () => {
  const start = garden(plant({ gotOn: addDays(TODAY, -3) }));
  const started = startRescue(start, 'a', 'mites', TODAY);
  const id = rescueOf(only(started))!.id;
  const look = (days: number, how: 'better' | 'same' | 'worse') => (one: Garden) => noteLook(one, 'a', id, addDays(TODAY, days), how);

  test('comes before settling in, and asks again after ten days for mites', () => {
    expect(visitOf(only(start), TODAY)).toHaveProperty('settling');
    expect(visitOf(only(started), TODAY)).toMatchObject({ on: addDays(TODAY, 10), rescue: { cause: 'mites' } });
    expect(visitOf(only(look(12, 'same')(started)), TODAY)!.on).toBe(addDays(TODAY, 22));
  });
  test('needs help until it is better', () => {
    expect([start, started, look(10, 'better')(started), look(10, 'worse')(started)].map((one) => doing(only(one)))).toEqual([undefined, 'help', 'watch', 'help']);
  });
  test('knows when it is stuck, and when it is mending', () => {
    const after = (...how: ('better' | 'same' | 'worse')[]) => {
      const rescue = rescueOf(only(how.reduce((one, next, i) => look(10 * (i + 1), next)(one), started)))!;
      return isStuck(rescue) ? 'stuck' : isMending(rescue) ? 'mending' : '';
    };
    expect([after(), after('same'), after('worse'), after('same', 'same'), after('better'), after('better', 'better'), after('better', 'better', 'worse')]).toEqual(['', '', 'stuck', 'stuck', '', 'mending', 'stuck']);
  });
  test('a second look on the same day corrects the first', () => {
    expect(rescueOf(only(look(10, 'better')(look(10, 'worse')(started))))!.looks).toEqual([{ on: addDays(TODAY, 10), how: 'better' }]);
  });
  test('steps can be ticked and unticked', () => {
    const ticked = tickStep(started, 'a', id, 'wash');
    expect(rescueOf(only(ticked))!.done).toEqual(['wash']);
    expect(rescueOf(only(tickStep(ticked, 'a', id, 'wash')))!.done).toEqual([]);
  });
  test('ends when it recovers, when another begins, or with the plant', () => {
    expect(only(endRescue(started, 'a', id, TODAY, 'recovered')).rescues![0].end).toEqual({ on: TODAY, how: 'recovered' });
    const second = only(startRescue(started, 'a', 'wet', TODAY));
    expect([second.rescues![0].end?.how, rescueOf(second)!.cause]).toEqual(['stopped', 'wet']);
    const left = (why: 'died' | 'given') => only(withPlant(started, tidy(plant({ status: 'past', end: { why, on: TODAY, cause: 'pests' } }), TODAY), TODAY));
    expect([left('died').rescues![0].end?.how, left('given').rescues![0].end?.how]).toEqual(['lost', 'stopped']);
    expect([left('died').end, left('given').end]).toEqual([{ why: 'died', on: TODAY, cause: 'pests' }, { why: 'given', on: TODAY }]);
  });
  test('editing the plant keeps its plans and check-ins', () => {
    const fine = noteFine(started, 'a', TODAY);
    const edited = only(withPlant(fine, plant({ name: 'Bob' }), TODAY));
    expect([edited.name, edited.rescues, edited.fine]).toEqual(['Bob', only(started).rescues, [TODAY]]);
  });
});

test('sees a pattern in what died, when there is one', () => {
  const past = (...causes: ('wet' | 'dry' | undefined)[]) => pattern(causes.map((cause) => plant({ status: 'past', end: { why: 'died', on: TODAY, cause } })));
  expect([past(), past('wet'), past('wet', 'dry'), past('wet', 'wet', 'dry', 'dry')]).toEqual([undefined, undefined, undefined, undefined]);
  expect(past('wet', 'dry', undefined, 'wet')).toEqual({ cause: 'wet', count: 2, of: 3 });
});

test('a plan you ended can be taken back, unless another one began', () => {
  const earlier = { id: 'r0', cause: 'wet', on: '2026-11-01', end: { on: '2026-11-20', how: 'recovered' } } as const;
  const begun = garden(plant({ rescues: [earlier, { id: 'r1', cause: 'mites', on: '2026-12-01' }] }));
  const ended = endRescue(begun, 'a', 'r1', '2026-12-10', 'stopped');
  expect(reopenRescue(ended, 'a', 'r1')).toEqual(begun);
  const other = startRescue(ended, 'a', 'wet', TODAY);
  expect(reopenRescue(other, 'a', 'r1')).toEqual(other);
});
