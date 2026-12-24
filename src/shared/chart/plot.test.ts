import { it, expect } from 'vitest';
import { bandData, withGaps } from './plot';
import { hour, iso } from '../utils/date';
it('uses absolute band edges across zero and breaks both sides of missing bounds', () => {
  const a = { timestamp: iso(0), lower: 8, upper: 12, value: 10 };
  const b = { timestamp: iso(hour), lower: -3, upper: 2, value: 0 };
  expect(bandData([a, b], hour)).toEqual([[0, 8, 12, hour, -3, 2]]);
  const c = { ...b, timestamp: iso(2 * hour) };
  const isolated = [
    [0, 8, 12, 0, 8, 12],
    [2 * hour, -3, 2, 2 * hour, -3, 2]
  ];
  expect(bandData([a, { ...b, lower: undefined }, c], hour)).toEqual(isolated);
  expect(bandData([a, c], hour)).toEqual(isolated);
  expect(withGaps([a, c], hour)).toEqual([
    [0, 10],
    [hour, null],
    [2 * hour, 0]
  ]);
});
