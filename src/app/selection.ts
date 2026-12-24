import { createContext, useContext, useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/shared/api/client';
import { type DatePreset, localTime, resolvePresetRange } from '@/shared/utils/date';

export const pollSeconds = 30;
export function useSelection(clock: () => number) {
  const client = useQueryClient();
  const [now, tick] = useState(clock);
  const [fixed, setFixed] = useState<number>();
  const [preset, setPreset] = useState<DatePreset>('24h');
  const [lead, setLead] = useState(60);
  const [cityId, chooseCity] = useState('tirana');
  const [stationId, chooseStation] = useState('');
  const [key, chooseMetric] = useState('pm25');
  const cities = useQuery({ queryKey: ['cities'], queryFn: ({ signal }) => apiClient.cities(signal) });
  const city = cities.data?.find((c) => c.id === cityId) ?? cities.data?.[0];
  const stations = useQuery({
    queryKey: ['stations', city?.id],
    enabled: !!city,
    queryFn: ({ signal }) => apiClient.stations(city!.id, signal)
  });
  const station =
    stations.data?.find((s) => s.id === stationId) ??
    stations.data?.find((s) => s.isDefault) ??
    stations.data?.[0];
  const metrics = useQuery({
    queryKey: ['metrics'],
    queryFn: ({ signal }) => apiClient.metrics(signal)
  });
  const metric = metrics.data?.find((m) => m.key === key) ?? metrics.data?.[0];
  const meta = useQuery({ queryKey: ['meta'], queryFn: ({ signal }) => apiClient.meta(signal) });
  useEffect(() => {
    if (fixed !== undefined) return;
    const refresh = () => {
      if (document.hidden) return;
      tick(clock());
      void client.invalidateQueries(
        { predicate: (q) => q.meta?.rolling === true || q.state.status === 'error' },
        { cancelRefetch: false }
      );
    };
    const timer = window.setInterval(refresh, pollSeconds * 1000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [client, clock, fixed]);

  return {
    cities,
    city,
    stations,
    station,
    metrics,
    metric,
    meta,
    chooseCity: (id: string) => {
      chooseCity(id);
      chooseStation('');
    },
    chooseStation,
    chooseMetric,
    now: fixed ?? now,
    clock,
    fixed,
    preset,
    setPreset,
    lead,
    setLead,
    range: resolvePresetRange(preset, now, fixed),
    toggleFixed: () => {
      const t = clock();
      tick(t);
      setFixed(fixed === undefined ? t : undefined);
    },
    local: localTime(city?.timezone ?? 'UTC')
  };
}
export const SelectionContext = createContext<ReturnType<typeof useSelection> | null>(null);
export function useAppState() {
  const state = useContext(SelectionContext);
  if (!state) throw new Error('Missing AppProviders');
  return state;
}
export function useStation() {
  const state = useAppState();
  const { city, station, metric } = state;
  if (!city || !station || !metric) throw new Error('Missing station context');
  return { ...state, city, station, metric };
}
