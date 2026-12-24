import type { UseQueryResult } from '@tanstack/react-query';
import { useStation } from '@/app/selection';
import { freshness } from '../utils/date';
import type { ObservationPoint, PredictionPoint } from '../domain/types';

type Query = Pick<UseQueryResult, 'isPending' | 'isError' | 'refetch' | 'isFetching' | 'data'>;
export function Status({
  query: q,
  name,
  empty = false
}: {
  query: Query;
  name: string;
  empty?: boolean;
}) {
  if (q.isPending) return <p role="status">Loading {name}…</p>;
  if (q.isError || empty)
    return (
      <p className="notice" role="status">
        {q.isError ? (q.data ? 'Refresh failed. Showing cached ' : 'Unable to load ') : 'No '}
        {name}.{' '}
        <button disabled={q.isFetching} onClick={() => void q.refetch()}>
          {q.isFetching ? 'Retrying…' : 'Retry'}
        </button>
      </p>
    );
  return null;
}
export function SeriesStatus({
  query,
  name,
  rows,
  excluded = 0
}: {
  query: Query;
  name: string;
  rows: (ObservationPoint | PredictionPoint)[];
  excluded?: number;
}) {
  const { now, meta } = useStation();
  const last = rows.filter((row) => !('quality' in row) || row.quality === 'good').at(-1);
  const stale = last && freshness(last.timestamp, now, meta.data?.dataCadenceSeconds).stale;
  return (
    <>
      <Status query={query} name={name} empty={!rows.length} />
      {stale && (
        <p className="notice">
          Stale {name}. <button onClick={() => void query.refetch()}>Retry</button>
        </p>
      )}
      {excluded > 0 && (
        <p className="notice">
          {excluded} {name} excluded
        </p>
      )}
    </>
  );
}
