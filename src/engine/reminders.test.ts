import { describe, expect, test } from 'vitest';
import { addDays } from './plants.ts';
import { planReminders } from './reminders.ts';

const NOW = new Date(2026, 11, 22, 8, 0);
const plan = (due: Record<string, string>, now = NOW, time = '09:00') =>
  planReminders(Object.entries(due).map(([name, on]) => ({ name, on })), time, now).map(({ on, plants }) => `${on.slice(5)} ${plants.join('+')}`);

describe('reminders', () => {
  test('one on the day something is due, with everything that still waits', () => {
    expect(plan({ Fern: '2026-12-24', Aloe: '2026-12-25' }).slice(0, 3)).toEqual(['12-24 Fern', '12-25 Fern+Aloe', '12-28 Fern+Aloe']);
  });
  test('something overdue comes up the next time the clock says nine, then every third day', () => {
    expect(plan({ Fern: '2026-12-01' }).slice(0, 3)).toEqual(['12-22 Fern', '12-25 Fern', '12-28 Fern']);
  });
  test('never one from the past, because an iPhone would show it at once', () => {
    expect(plan({ Fern: '2026-12-22' }, new Date(2026, 11, 22, 9, 0))[0]).toBe('12-23 Fern');
    expect(plan({ Fern: '2026-12-22' }, new Date(2026, 11, 22, 8, 59, 30))[0]).toBe('12-23 Fern');
    expect(plan({ Fern: '2026-12-22' }, new Date(2026, 11, 22, 8, 58))[0]).toBe('12-22 Fern');
  });
  test('at the time you chose, on the clock of the phone, also after it changes to summer time', () => {
    const [first] = planReminders([{ name: 'Fern', on: '2026-12-22' }], '18:45', NOW);
    expect(first.at).toEqual(new Date(2026, 11, 22, 18, 45));
    for (const { at } of planReminders([{ name: 'Fern', on: '2026-02-20' }], '09:00', new Date(2026, 1, 20))) expect(at.getHours()).toBe(9);
  });
  test('none without plants, and never more than an iPhone keeps', () => {
    expect(plan({})).toEqual([]);
    const many = Object.fromEntries(Array.from({ length: 80 }, (_, i) => [`Plant ${i}`, addDays('2026-12-22', i)]));
    expect(plan(many)).toHaveLength(50);
  });
});
