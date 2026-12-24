import { env } from '../config/env';
import { citySchema, healthSchema, metaSchema, metricDefinitionSchema, stationSchema } from './schemas';
import {
  citiesSeed,
  getMockHealth,
  getMockMeta,
  getMockObservations,
  getMockPredictions,
  getMockRun,
  getMockStations,
  metricsSeed
} from './mockData';
import { forecasts, observations, type WindowScope } from '../compute/series';

async function http(path: string, signal: AbortSignal): Promise<unknown> {
  const response = await fetch(env.apiBaseUrl + '/' + path, { signal });
  if (!response.ok) throw new Error('HTTP ' + response.status);
  return response.json();
}
export type RequestScope = WindowScope & { cityId: string };
const params = ({ cityId, stationId, from, to, metric }: RequestScope) =>
  new URLSearchParams({ cityId, stationId, from, to, metrics: metric });

export const apiClient = {
  cities: async (signal: AbortSignal) =>
    citySchema.array().parse(env.mock ? citiesSeed : await http('cities', signal)),
  stations: async (cityId: string, signal: AbortSignal) =>
    stationSchema
      .array()
      .parse(
        env.mock
          ? getMockStations(cityId)
          : await http('stations?' + new URLSearchParams({ cityId }), signal)
      )
      .filter((s) => s.cityId === cityId),
  metrics: async (signal: AbortSignal) =>
    metricDefinitionSchema.array().parse(env.mock ? metricsSeed : await http('metrics', signal)),
  meta: async (signal: AbortSignal) =>
    metaSchema.parse(env.mock ? getMockMeta() : await http('meta', signal)),
  observations: async (s: RequestScope, signal: AbortSignal) =>
    observations(
      env.mock
        ? getMockObservations(s.from, s.to, [s.metric], s.cityId, s.stationId, Date.parse(s.to))
        : await http('observations?' + params(s), signal),
      s
    ),
  history: async (s: RequestScope, lead: number, signal: AbortSignal, model?: string) => {
    const query = params(s);
    query.set('horizon', String(lead));
    return forecasts(
      env.mock
        ? getMockPredictions(s.from, s.to, [s.metric], lead, s.cityId, s.stationId, Date.parse(s.to))
        : await http('predictions?' + query, signal),
      s,
      lead,
      model
    );
  },
  forward: (s: RequestScope) => {
    if (!env.mock) throw new Error('No forward run endpoint');
    return forecasts(getMockRun(Date.parse(s.to), s.stationId, s.metric), s, null);
  },
  health: async (s: RequestScope, signal: AbortSignal) =>
    healthSchema.parse(
      env.mock
        ? getMockHealth(s.from, s.to, s.cityId, s.stationId, s.metric)
        : await http('health?' + params(s), signal)
    )
};
