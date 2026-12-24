import { hour, minute, iso } from '../utils/date';
import type {
  City,
  HealthSnapshot,
  MetaSnapshot,
  MetricDefinition,
  ObservationPoint,
  PredictionPoint,
  Station
} from '@/shared/domain/types';

const hashString = (input: string) =>
  input.split('').reduce((acc, char) => ((acc << 5) - acc + char.charCodeAt(0)) | 0, 0) >>> 0;

const stationsSeed: Station[] = [
  {
    id: 'tirana-central',
    cityId: 'tirana',
    name: 'Tirana Central',
    lat: 41.3275,
    lon: 19.8187,
    isDefault: true
  },
  { id: 'tirana-park', cityId: 'tirana', name: 'Lake Park (fictional)', lat: 41.306, lon: 19.82 },
  {
    id: 'elbasan-central',
    cityId: 'elbasan',
    name: 'Elbasan Central',
    lat: 41.1125,
    lon: 20.0822,
    isDefault: true
  }
];

export const citiesSeed: City[] = [
  {
    id: 'tirana',
    name: 'Tirana',
    lat: 41.3275,
    lon: 19.8187,
    timezone: 'Europe/Tirane',
    stations: stationsSeed.filter((station) => station.cityId === 'tirana')
  },
  {
    id: 'elbasan',
    name: 'Elbasan',
    lat: 41.1125,
    lon: 20.0822,
    timezone: 'Europe/Tirane',
    stations: stationsSeed.filter((station) => station.cityId === 'elbasan')
  }
];

export const metricsSeed: MetricDefinition[] = [
  { key: 'pm25', label: 'PM2.5', unit: 'µg/m³', category: 'pollutant', averagingMinutes: 15 },
  { key: 'pm10', label: 'PM10', unit: 'µg/m³', category: 'pollutant', averagingMinutes: 15 },
  { key: 'temp', label: 'Temperature', unit: '°C', category: 'meteo' },
  { key: 'rh', label: 'Humidity', unit: '%', category: 'meteo' },
  { key: 'wind', label: 'Wind speed', unit: 'm/s', category: 'meteo' }
];

export const getMockStations = (cityId: string) => stationsSeed.filter((s) => s.cityId === cityId);
export const step = 15 * minute;
const version = 'diurnal-demo-1';
const limit = (key: string, n: number) =>
  key === 'temp' ? n : Math.max(0, key === 'rh' ? Math.min(n, 100) : n);
const round = (n: number) => Math.round(n * 100) / 100;
const floor = (t: number) => Math.floor(t / step) * step;
function samples(from: number, to: number) {
  const times: number[] = [];
  for (let t = Math.ceil(from / step) * step; t <= to; t += step) times.push(t);
  return times;
}
function sample(t: number, stationId: string, metric: string): ObservationPoint[] {
  const park = stationId === 'tirana-park';
  const industrial = stationId === 'elbasan-central';
  const slot = t / step;
  if (slot % 151 === 31 || (park && slot % 96 < 5)) return [];
  const delay = slot % 113 === 42 ? 3 * step : 0;
  const hash = hashString(stationId + ':' + metric + ':' + t);
  const noise = (Math.imul(hash ^ (hash >>> 16), 0x45d9f3b) >>> 0) / 4294967296 - 0.5;
  const h = (t / hour + 1) % 24;
  const peak = (center: number) => Math.exp(-(((h - center) / 2.4) ** 2));
  const wave =
    Math.sin((t / hour) * 1.3) + 0.55 * Math.cos((t / hour) * 2.7) + Math.sin((t / hour) * 0.41);
  const pm =
    (industrial ? 17 : park ? 6 : 11) +
    (industrial ? 1.3 : park ? 0.57 : 1) * (8 * peak(8) + 12 * peak(19) + 1.8 * wave + 3 * noise);
  const warmth = Math.cos(((h - 14) * Math.PI) / 12);
  const values: Record<string, number> = {
    pm25: pm,
    pm10: pm * 1.45 + 5,
    temp:
      13 - 11 * Math.cos((t / hour / 24 / 365.25) * 2 * Math.PI) + 6 * warmth + noise - (park ? 2 : 0),
    rh: 64 - 20 * warmth + wave * 4 + noise * 5,
    wind: 2.8 + wave * 0.8 + noise
  };
  return [
    {
      timestamp: iso(t),
      availableAt: iso(t + delay),
      metric,
      stationId,
      unit: metricsSeed.find((m) => m.key === metric)?.unit ?? '',
      value: round(limit(metric, values[metric])),
      quality: slot % 251 === 21 ? 'suspect' : 'good',
      source: 'demo'
    }
  ];
}
export const getMockObservations = (
  from: string,
  to: string,
  metrics: string[],
  cityId: string,
  stationId: string,
  now = Date.now()
) => {
  const end = Math.min(Date.parse(to), now);
  if (!getMockStations(cityId).some((s) => s.id === stationId)) return [];
  return samples(Date.parse(from), end)
    .flatMap((t) => metrics.flatMap((metric) => sample(t, stationId, metric)))
    .filter((p) => Date.parse(p.availableAt ?? p.timestamp) <= end);
};

// Blend persistence with the change at the same hours one day earlier.
// Input is one scoped series. Both sampling and delivery must predate the run.
export function predict(history: ObservationPoint[], issue: number, lead: number): PredictionPoint[] {
  const target = issue + lead * minute;
  const recent = (until: number) =>
    [...history]
      .reverse()
      .find(
        (p) =>
          p.quality === 'good' &&
          Date.parse(p.timestamp) <= Math.min(issue, until) &&
          Date.parse(p.availableAt ?? p.timestamp) <= issue
      );
  const current = recent(issue);
  if (!current) return [];
  const { stationId, metric, unit } = current;
  const prior = recent(issue - 24 * hour) ?? current;
  const analog = recent(target - 24 * hour) ?? prior;
  const value = limit(metric, current.value + 0.68 * (analog.value - prior.value));
  const width = (metric === 'wind' ? 0.45 : 1.35) * Math.sqrt(lead / 60);
  return [
    {
      stationId,
      metric,
      unit,
      timestamp: iso(target),
      generatedAt: iso(issue),
      horizonMinutes: lead,
      modelVersion: version,
      value: round(value),
      lower: round(limit(metric, value - width)),
      upper: round(limit(metric, value + width))
    }
  ];
}
function run(issue: number, leads: number[], stationId: string, metric: string) {
  // Build only the recent and prior-day neighborhoods, never the target observation.
  const instants = new Set<number>();
  for (const center of [issue, issue - 24 * hour, ...leads.map((l) => issue - 24 * hour + l * minute)]) {
    for (let i = 0; i <= 6; i++) instants.add(center - i * step);
  }
  const history = [...instants].sort((a, b) => a - b).flatMap((t) => sample(t, stationId, metric));
  return leads.flatMap((lead) => predict(history, issue, lead));
}
export const getMockPredictions = (
  from: string,
  to: string,
  metrics: string[],
  lead: number,
  cityId: string,
  stationId: string,
  now = Date.now()
) =>
  getMockStations(cityId).some((s) => s.id === stationId)
    ? samples(Date.parse(from), Math.min(Date.parse(to), now)).flatMap((t) =>
        metrics.flatMap((metric) => run(t - lead * minute, [lead], stationId, metric))
      )
    : [];
export const getMockRun = (end: number, stationId: string, metric: string) =>
  run(floor(end), [60, 120, 180, 240, 300, 360], stationId, metric);
export function getMockHealth(
  from: string,
  to: string,
  cityId: string,
  stationId: string,
  metric: string
): HealthSnapshot {
  const points = getMockObservations(from, to, [metric], cityId, stationId, Date.parse(to));
  const count = samples(Date.parse(from), Date.parse(to)).length;
  const uptimePct = count ? round((100 * points.length) / count) : 0;
  return {
    uptimePct,
    missingPct: round(100 - uptimePct),
    outlierCount: points.filter((p) => p.quality !== 'good').length,
    lastSeenAt: points.at(-1)?.timestamp ?? null,
    modelVersion: version
  };
}
export const getMockMeta = (): MetaSnapshot => ({
  appVersion: '3.0-demo',
  schemaVersion: '2026.02',
  modelVersion: version,
  dataCadenceSeconds: step / 1000,
  environment: 'demo'
});
