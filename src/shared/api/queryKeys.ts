import type { DatePreset } from '../utils/date';
import type { Scope } from '../domain/types';

// An advancing window shares its cache entry. Fixed windows and station contexts never do.
export const seriesKey = (
  kind: string,
  scope: Scope & { cityId: string },
  preset: DatePreset,
  fixed?: number,
  lead?: number,
  model?: string
) =>
  [
    kind,
    scope.cityId,
    scope.stationId,
    scope.metric,
    scope.unit,
    preset,
    fixed ?? 'rolling',
    lead,
    model
  ] as const;
