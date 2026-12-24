import { useQuery } from '@tanstack/react-query';
import { apiClient, type RequestScope } from '../api/client';
import { seriesKey } from '../api/queryKeys';
import { useStation } from '@/app/selection';
import { resolvePresetRange } from '../utils/date';
import { env } from '../config/env';

function useSeries<T>(
  kind: string,
  load: (s: RequestScope, signal: AbortSignal) => Promise<T> | T,
  enabled = true
) {
  const { city, station, metric, preset, fixed, clock, lead, meta } = useStation();
  const scope = { cityId: city.id, stationId: station.id, metric: metric.key, unit: metric.unit };
  const historical = kind === 'history';
  return useQuery({
    enabled,
    queryKey: seriesKey(
      kind,
      scope,
      preset,
      fixed,
      historical ? lead : undefined,
      historical ? meta.data?.modelVersion : undefined
    ),
    meta: { rolling: fixed === undefined && enabled },
    staleTime: fixed === undefined ? 0 : Infinity,
    queryFn: async ({ signal }) => {
      const range = resolvePresetRange(preset, clock(), fixed);
      const result = await load({ ...scope, ...range }, signal);
      return { ...result, retrieved: clock() };
    }
  });
}
export function useReadings() {
  const { lead, meta } = useStation();
  const obs = useSeries('observations', apiClient.observations);
  const history = useSeries(
    'history',
    (s, signal) => apiClient.history(s, lead, signal, meta.data?.modelVersion),
    !meta.isPending
  );
  return { obs, history };
}
export function useForward() {
  const { fixed } = useStation();
  return useSeries('forward', apiClient.forward, env.mock && fixed === undefined);
}
export const useHealth = () => useSeries('health', apiClient.health);
