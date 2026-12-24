import { useStation } from '@/app/selection';
import { useReadings } from '@/shared/hooks/useAirQueries';
import { RangeControls } from '@/shared/components/Toolbar';
import { SeriesStatus } from '@/shared/components/Status';
import { env } from '@/shared/config/env';

export function ExplorerPage() {
  const { city, metric, local } = useStation();
  const { obs, history } = useReadings();
  const rows = [...(obs.data?.rows ?? []), ...(history.data?.rows ?? [])].sort((a, b) =>
    b.timestamp.localeCompare(a.timestamp)
  );
  function download() {
    const csv = [
      'timestamp,metric,value,type',
      ...rows.map((r) =>
        [
          r.timestamp,
          '"' + r.metric.replace(/"/g, '""') + '"',
          r.value,
          'quality' in r ? 'observation' : 'prediction'
        ].join(',')
      )
    ].join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'airal-' + (env.mock ? 'demo-' : '') + city.id + '-' + metric.key + '.csv';
    a.click();
    URL.revokeObjectURL(url);
  }
  return (
    <section className="panel">
      <div className="panel-heading">
        <h2>
          {metric.label} · {city.timezone}
        </h2>
        <RangeControls />
      </div>
      <SeriesStatus
        query={obs}
        name="observations"
        rows={obs.data?.rows ?? []}
        excluded={obs.data?.excluded}
      />
      <SeriesStatus
        query={history}
        name="historical forecasts"
        rows={history.data?.rows ?? []}
        excluded={history.data?.excluded}
      />
      <button className="action" disabled={!rows.length} onClick={download}>
        Export CSV
      </button>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Local time</th>
              <th>Value ({metric.unit})</th>
              <th>Type</th>
              <th>Quality / issued</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.timestamp + ('quality' in r ? 'obs' : 'pred')}>
                <td>{local.detailed(r.timestamp)}</td>
                <td>{r.value}</td>
                <td>{'quality' in r ? 'Observation' : 'Historical · ' + r.horizonMinutes + ' min'}</td>
                <td>{'quality' in r ? r.quality : local.detailed(r.generatedAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
