import { expect, it } from 'vitest';
import { evaluate } from './evaluation';
import { hour, iso } from '../utils/date';
import { forecasts, observations } from './series';
const scope = { stationId: 'a', metric: 'pm25', unit: 'µg/m³', lead: 60, model: 'm', now: 4 * hour };
const obs = (h: number, value: number) => ({
  ...scope,
  timestamp: iso(h * hour),
  quality: 'good' as const,
  value
});
const pred = (h: number, value: number) => ({
  ...obs(h, value),
  generatedAt: iso((h - 1) * hour),
  horizonMinutes: 60,
  modelVersion: 'm'
});
it('scores elapsed, good, scoped UTC matches only with observed minus predicted sign', () => {
  const score = evaluate(
    [
      obs(1, 10),
      obs(2, 20),
      { ...obs(1, 999), stationId: 'b' },
      { ...obs(3, 50), quality: 'bad' },
      obs(5, 90)
    ],
    [
      { ...pred(1, 12), timestamp: '1970-01-01T02:00:00+01:00' },
      pred(2, 16),
      pred(3, 88),
      pred(5, 5),
      { ...pred(1, 8), stationId: 'b' },
      { ...pred(2, 3), modelVersion: 'x' },
      { ...pred(1, 7), unit: 'ppm' },
      { ...pred(1, 7), generatedAt: iso(hour) },
      { ...pred(1, 0), horizonMinutes: 120, generatedAt: iso(-hour) }
    ],
    scope
  );
  expect(score).toMatchObject({ matched: 2, excluded: 7, mae: 3, rmse: Math.sqrt(10), bias: 1 });
});
it('rejects conflicts, collapses copies and counts zero exclusions', () => {
  const p = pred(1, 1.23456789);
  expect(evaluate([obs(1, 0)], [p, p], scope)).toMatchObject({
    matched: 1,
    mae: p.value,
    mape: null,
    zeroExclusions: 1
  });
  for (const list of [
    [p, pred(1, 9)],
    [pred(1, 9), p]
  ])
    expect(evaluate([obs(1, 10)], list, scope).matched).toBe(0);
  expect(evaluate([obs(1, 9), obs(1, 10)], [p], scope).bias).toBeNull();
  expect(evaluate([{ ...obs(1, 9), quality: 'unknown' }], [p], scope).matched).toBe(0);
});
it('adapts scoped legacy wire fields, preserving offsets as instants and rejecting invalid data', () => {
  const s = { ...scope, from: iso(0), to: iso(hour) };
  const wire = { metric: 'pm25', value: 10, timestamp: '1970-01-01T02:00:00+01:00' };
  const prediction = { ...wire, horizonMinutes: 60, generatedAt: iso(0), modelVersion: 'm' };
  expect(forecasts([prediction], s, 60).rows[0]).toMatchObject({
    timestamp: iso(hour),
    stationId: 'a',
    unit: scope.unit,
    modelVersion: 'm'
  });
  expect(forecasts([prediction], s, null).rows).toHaveLength(0);
  const data = observations(
    [
      wire,
      { ...wire, timestamp: iso(0) },
      null,
      { ...wire, value: -1 },
      { ...wire, stationId: 'b' },
      { ...wire, timestamp: 'bad' }
    ],
    s
  );
  expect(data.rows.map((p) => p.timestamp)).toEqual([iso(0), iso(hour)]);
  expect(data.excluded).toBe(4);
});
it('shows legacy history with no version but never attributes its score to a named model', () => {
  const legacy = {
    timestamp: iso(hour),
    metric: 'pm25',
    value: 3,
    horizonMinutes: 60,
    generatedAt: iso(0)
  };
  const batch = forecasts([legacy], { ...scope, from: iso(0), to: iso(hour) }, 60, 'm');
  expect(batch.rows).toHaveLength(1);
  expect(evaluate([obs(1, 0)], batch.rows, scope).matched).toBe(0);
});
