import { z } from 'zod';
import { observationSchema, predictionSchema } from '@/shared/api/schemas';
import type { ObservationPoint, PredictionPoint, Scope } from '@/shared/domain/types';
import { minute } from '@/shared/utils/date';

export const compatible = (a: string, b: string) => a.normalize('NFKC') === b.normalize('NFKC');
export const matches = (row: Scope, s: Scope) =>
  row.stationId === s.stationId && row.metric === s.metric && compatible(row.unit, s.unit);
export const physical = (metric: string, n: number) =>
  Number.isFinite(n) &&
  (!['pm25', 'pm10', 'wind', 'rh'].includes(metric) || n >= 0) &&
  (metric !== 'rh' || n <= 100);
export const consistent = (p: PredictionPoint) =>
  p.horizonMinutes > 0 &&
  Number.isInteger(p.horizonMinutes) &&
  Date.parse(p.timestamp) - Date.parse(p.generatedAt) === p.horizonMinutes * minute;

// Collapse identical copies. A conflicting pair has no defensible winner, regardless of order.
export function uniqueTimes<T extends { timestamp: string }>(rows: T[], same: (a: T, b: T) => boolean) {
  const index = new Map<number, T | null>();
  for (const row of rows) {
    const time = Date.parse(row.timestamp);
    if (!Number.isFinite(time)) continue;
    const old = index.get(time);
    if (old === undefined) index.set(time, row);
    else if (old && !same(old, row)) index.set(time, null);
  }
  return [...index.entries()].sort(([a], [b]) => a - b).flatMap(([, v]) => (v ? [v] : []));
}
export const uniqueObservations = (rows: ObservationPoint[]) =>
  uniqueTimes(
    rows,
    (a, b) =>
      a.value === b.value &&
      a.quality === b.quality &&
      a.availableAt === b.availableAt &&
      a.source === b.source
  );
export const uniquePredictions = (rows: PredictionPoint[]) =>
  uniqueTimes(
    rows,
    (a, b) =>
      a.value === b.value &&
      a.lower === b.lower &&
      a.upper === b.upper &&
      a.modelVersion === b.modelVersion &&
      a.generatedAt === b.generatedAt
  );

export type WindowScope = Scope & { from: string; to: string };
const inside = (s: WindowScope, t: string) => t >= s.from && t <= s.to;
function batch<T>(rows: T[], count: number) {
  return { rows, excluded: count - rows.length };
}
// Only an explicitly scoped legacy request may supply missing station and unit.
export function observations(raw: unknown, s: WindowScope) {
  const input = z.array(z.unknown()).parse(raw);
  const points = input.flatMap((item) => {
    const result = observationSchema.safeParse(item);
    if (!result.success) return [];
    const p = result.data;
    if (
      !inside(s, p.timestamp) ||
      (p.availableAt && (p.availableAt > s.to || p.availableAt < p.timestamp)) ||
      !physical(p.metric, p.value)
    )
      return [];
    if (!matches({ ...s, ...p, stationId: p.stationId ?? s.stationId, unit: p.unit ?? s.unit }, s))
      return [];
    return [{ ...p, stationId: s.stationId, unit: s.unit, quality: p.quality ?? ('unknown' as const) }];
  });
  return batch(uniqueObservations(points), input.length);
}
export function forecasts(raw: unknown, s: WindowScope, lead: number | null, model?: string) {
  const input = z.array(z.unknown()).parse(raw);
  const points = input.flatMap((item) => {
    const result = predictionSchema.safeParse(item);
    if (!result.success) return [];
    const p = result.data;
    const point = {
      ...p,
      stationId: p.stationId ?? s.stationId,
      unit: p.unit ?? s.unit,
      modelVersion: p.modelVersion ?? 'Unspecified'
    };
    if (!matches(point, s) || !consistent(point) || !physical(p.metric, p.value) || p.generatedAt > s.to)
      return [];
    if (lead === null ? p.timestamp <= s.to : !inside(s, p.timestamp) || p.horizonMinutes !== lead)
      return [];
    if (model && p.modelVersion && point.modelVersion !== model) return [];
    if (
      p.lower === undefined ||
      p.upper === undefined ||
      p.lower > p.upper ||
      !physical(p.metric, p.lower) ||
      !physical(p.metric, p.upper)
    ) {
      point.lower = point.upper = undefined;
    }
    return [point];
  });
  // Preserve unversioned legacy history alone. Never merge it into a known model.
  const selected =
    model && points.some((p) => p.modelVersion === model)
      ? points.filter((p) => p.modelVersion === model)
      : points;
  const versions = new Set(selected.map((p) => p.modelVersion));
  if (versions.size > 1) throw new Error('Multiple model versions and no selected model');
  if (lead === null && new Set(selected.map((p) => p.generatedAt)).size > 1)
    throw new Error('Mixed issue times');
  return batch(uniquePredictions(selected), input.length);
}
