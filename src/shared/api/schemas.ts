import { z } from 'zod';

const instant = z
  .string()
  .datetime({ offset: true })
  .refine((v) => Number.isFinite(Date.parse(v)))
  .transform((v) => new Date(v).toISOString());
const id = z.string().trim().min(1);
export const stationSchema = z.object({
  id: id,
  cityId: id,
  name: z.string(),
  lat: z.number(),
  lon: z.number(),
  isDefault: z.boolean().optional()
});

export const citySchema = z.object({
  id: id,
  name: z.string(),
  lat: z.number(),
  lon: z.number(),
  timezone: id.refine((timeZone) => {
    try {
      new Intl.DateTimeFormat('en', { timeZone });
      return true;
    } catch {
      return false;
    }
  }),
  bounds: z
    .object({ north: z.number(), south: z.number(), east: z.number(), west: z.number() })
    .optional(),
  stations: stationSchema.array().optional()
});

export const metricDefinitionSchema = z.object({
  key: id,
  label: z.string(),
  unit: id,
  averagingMinutes: z.number().positive().optional(),
  category: z.enum(['pollutant', 'meteo', 'sensor']),
  defaultColor: z.string().optional()
});

export const observationSchema = z.object({
  timestamp: instant,
  metric: z.string(),
  value: z.number().finite(),
  unit: id.optional(),
  availableAt: instant.optional(),
  quality: z.enum(['good', 'suspect', 'bad']).optional(),
  source: z.string().optional(),
  stationId: z.string().optional()
});

export const predictionSchema = z.object({
  timestamp: instant,
  generatedAt: instant,
  horizonMinutes: z.number().int().positive(),
  metric: z.string(),
  value: z.number().finite(),
  unit: id.optional(),
  lower: z.number().optional(),
  upper: z.number().optional(),
  modelVersion: id.optional(),
  stationId: z.string().optional()
});

export const healthSchema = z.object({
  uptimePct: z.number(),
  missingPct: z.number(),
  outlierCount: z.number(),
  lastSeenAt: instant.nullable(),
  modelVersion: id
});

export const metaSchema = z.object({
  appVersion: z.string(),
  schemaVersion: z.string(),
  modelVersion: id,
  dataCadenceSeconds: z.number().int().positive(),
  environment: z.string()
});
