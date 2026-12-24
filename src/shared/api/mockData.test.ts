import { expect, it } from 'vitest';
import { getMockObservations, getMockPredictions } from './mockData';

const from = '2025-01-01T00:00:00.000Z';
const to = '2025-01-02T00:00:00.000Z';
const station = 'tirana-central';
it('keeps the same samples in overlapping windows', () => {
  const read = (start: string) => getMockObservations(start, to, ['pm25'], 'tirana', station);
  const later = read('2025-01-01T12:00:00.000Z');
  expect(later.length).toBeGreaterThan(2);
  expect(read(from).slice(-later.length)).toEqual(later);
});
it('does not use the target observations times 1.08', () => {
  const obs = getMockObservations(from, to, ['pm25'], 'tirana', station);
  const predictions = getMockPredictions(from, to, ['pm25'], 60, 'tirana', station);
  expect(predictions.some((p, i) => p.value !== Number((obs[i].value * 1.08).toFixed(2)))).toBe(true);
});

import { getMockRun, predict, step, getMockHealth } from './mockData';
import { iso, hour, resolvePresetRange } from '../utils/date';
it('advances on a sampling boundary but preserves a fixed window', () => {
  const end = Date.parse(to);
  const read = (now: number, fixed?: number) => {
    const r = resolvePresetRange('24h', now, fixed);
    return getMockObservations(r.from, r.to, ['pm25'], 'tirana', station, now);
  };
  expect(read(end - 1).at(-1)?.timestamp).toBe(iso(end - step));
  expect(read(end).at(-1)?.timestamp).toBe(to);
  expect(read(end + step, end)).toEqual(read(end));
  expect(getMockHealth(from, to, 'tirana', station, 'pm25').lastSeenAt).toBe(to);
});
it('uses only information delivered at issue time and changes issue for a fixed target', () => {
  const issue = Date.parse(to);
  const history = getMockObservations(
    from,
    iso(issue + hour),
    ['pm25'],
    'tirana',
    station,
    issue + hour
  );
  const altered = history.map((p) =>
    Date.parse(p.availableAt ?? p.timestamp) > issue ? { ...p, value: 1000 } : p
  );
  expect(altered).not.toEqual(history);
  expect(predict(altered, issue, 60)).toEqual(predict(history, issue, 60));
  const run = getMockRun(issue, station, 'pm25');
  expect(run.map((p) => Date.parse(p.timestamp) - issue)).toEqual(
    [1, 2, 3, 4, 5, 6].map((h) => h * hour)
  );
  expect(run.every((p) => p.generatedAt === to)).toBe(true);
  for (const lead of [60, 180, 1440]) {
    const point = getMockPredictions(from, to, ['pm25'], lead, 'tirana', station).at(-1);
    expect(point?.generatedAt).toBe(iso(issue - lead * 60000));
  }
});
