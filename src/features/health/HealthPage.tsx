import { useStation } from '@/app/selection';
import { useHealth } from '@/shared/hooks/useAirQueries';
import { RangeControls } from '@/shared/components/Toolbar';
import { Status } from '@/shared/components/Status';
import { summarizeHealth } from './healthDomain';
import { freshness } from '@/shared/utils/date';
export function HealthPage() {
  const { meta, local, now } = useStation();
  const health = useHealth();
  const snapshot = health.data;
  const stale =
    snapshot?.lastSeenAt && freshness(snapshot.lastSeenAt, now, meta.data?.dataCadenceSeconds).stale;
  return (
    <>
      <section className="panel">
        <div className="panel-heading">
          <h2>Station report</h2>
          <RangeControls health />
        </div>
        <Status query={health} name="station report" />
        {snapshot && (
          <>
            <div className="stats">
              {summarizeHealth(snapshot).map((s) => (
                <div key={s.label}>
                  {s.label}
                  <b>{s.value}</b>
                </div>
              ))}
            </div>
            <p>Last seen · {snapshot.lastSeenAt ? local.detailed(snapshot.lastSeenAt) : 'No samples'}</p>
            <p>Retrieved · {local.detailed(snapshot.retrieved)}</p>
            {(stale || !snapshot.lastSeenAt) && (
              <p className="notice">
                {stale ? 'Stale station report. ' : ''}
                <button onClick={() => void health.refetch()}>Retry</button>
              </p>
            )}
          </>
        )}
      </section>
      {meta.data && (
        <section className="panel">
          <h2>Service metadata</h2>
          <p>
            {meta.data.environment} · {meta.data.appVersion} · Schema {meta.data.schemaVersion}
          </p>
          <p>
            Model {meta.data.modelVersion} · Sampling cadence {meta.data.dataCadenceSeconds}s
          </p>
        </section>
      )}
    </>
  );
}
