import type { HealthSnapshot } from '@/shared/domain/types';

export const summarizeHealth = (snapshot: HealthSnapshot) => [
  { label: 'Uptime', value: `${snapshot.uptimePct}%` },
  { label: 'Missing', value: `${snapshot.missingPct}%` },
  { label: 'Outliers', value: snapshot.outlierCount },
  { label: 'Model', value: snapshot.modelVersion }
];
