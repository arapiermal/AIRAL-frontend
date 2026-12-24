import type { ObservationPoint, PredictionPoint, Scope } from '@/shared/domain/types';
import { matches, consistent, physical, uniqueObservations, uniquePredictions } from './series';
import { iso } from '@/shared/utils/date';
import { z } from 'zod';

const instant = z.string().datetime({ offset: true });
export function evaluate(
  observations: ObservationPoint[],
  predictions: PredictionPoint[],
  s: Scope & { lead: number; model: string; now: number }
) {
  const actual = uniqueObservations(
    observations.filter(
      (p) =>
        matches(p, s) &&
        instant.safeParse(p.timestamp).success &&
        p.quality === 'good' &&
        physical(p.metric, p.value) &&
        (!p.availableAt || Date.parse(p.availableAt) <= s.now)
    )
  );
  const index = new Map(actual.map((p) => [Date.parse(p.timestamp), p.value]));
  const eligible = predictions.filter(
    (p) =>
      matches(p, s) &&
      p.modelVersion === s.model &&
      s.model !== 'Unspecified' &&
      p.horizonMinutes === s.lead &&
      instant.safeParse(p.timestamp).success &&
      instant.safeParse(p.generatedAt).success &&
      consistent(p) &&
      physical(p.metric, p.value) &&
      Date.parse(p.timestamp) <= s.now
  );
  const residuals = uniquePredictions(
    eligible.map((p) => ({ ...p, generatedAt: iso(Date.parse(p.generatedAt)) }))
  ).flatMap((p) => {
    const observed = index.get(Date.parse(p.timestamp));
    return observed === undefined
      ? []
      : [
          {
            timestamp: iso(Date.parse(p.timestamp)),
            observed,
            predicted: p.value,
            residual: observed - p.value
          }
        ];
  });
  const matched = residuals.length;
  const mean = (f: (n: number) => number) =>
    residuals.reduce((sum, r) => sum + f(r.residual), 0) / matched;
  const ratio = ['pm25', 'pm10', 'wind', 'rh'].includes(s.metric);
  const nonzero = residuals.filter((r) => r.observed !== 0);
  return {
    residuals,
    matched,
    excluded: predictions.length - matched,
    mae: matched ? mean(Math.abs) : null,
    rmse: matched ? Math.sqrt(mean((n) => n * n)) : null,
    bias: matched ? mean((n) => n) : null,
    mape:
      ratio && nonzero.length
        ? (100 * nonzero.reduce((sum, r) => sum + Math.abs(r.residual / r.observed), 0)) / nonzero.length
        : null,
    zeroExclusions: ratio ? matched - nonzero.length : null
  };
}
