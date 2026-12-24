export type Station = {
  id: string;
  cityId: string;
  name: string;
  lat: number;
  lon: number;
  isDefault?: boolean;
};

export type City = {
  id: string;
  name: string;
  lat: number;
  lon: number;
  timezone: string;
  bounds?: { north: number; south: number; east: number; west: number };
  stations?: Station[];
};

export type MetricCategory = 'pollutant' | 'meteo' | 'sensor';

export type MetricDefinition = {
  key: string;
  label: string;
  unit: string;
  category: MetricCategory;
  averagingMinutes?: number;
  defaultColor?: string;
};

export type Scope = { stationId: string; metric: string; unit: string };
export type ObservationPoint = Scope & {
  timestamp: string;
  value: number;
  quality: 'good' | 'bad' | 'suspect' | 'unknown';
  availableAt?: string;
  source?: string;
};
export type PredictionPoint = Scope & {
  timestamp: string; // UTC target
  generatedAt: string; // UTC issue
  horizonMinutes: number;
  value: number;
  lower?: number;
  upper?: number;
  modelVersion: string;
};
export type HealthSnapshot = {
  uptimePct: number;
  missingPct: number;
  outlierCount: number;
  lastSeenAt: string | null;
  modelVersion: string;
};

export type MetaSnapshot = {
  appVersion: string;
  schemaVersion: string;
  modelVersion: string;
  dataCadenceSeconds: number;
  environment: 'mock' | 'production' | 'staging' | string;
};
