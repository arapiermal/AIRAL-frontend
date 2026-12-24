import { it, expect } from 'vitest';
import { seriesKey } from './queryKeys';
it('separates stations, leads and fixed snapshots', () => {
  const s = { cityId: 'tirana', stationId: 'one', metric: 'pm25', unit: 'µg/m³' };
  const key = seriesKey('history', s, '24h', undefined, 60);
  expect(key).not.toEqual(seriesKey('history', { ...s, stationId: 'two' }, '24h', undefined, 60));
  expect(key).not.toEqual(seriesKey('history', s, '24h', 0, 60));
  expect(key).not.toEqual(seriesKey('history', s, '24h', undefined, 180));
});
