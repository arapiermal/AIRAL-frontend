import { useState } from 'react';
import { Activity, ChartNoAxesCombined, ChevronDown, Clock3, Map, TrendingUp } from 'lucide-react';
import { useStation } from '@/app/selection';
import { useForward, useReadings } from '@/shared/hooks/useAirQueries';
import { SeriesStatus, Status } from '@/shared/components/Status';
import { RangeControls } from '@/shared/components/Toolbar';
import { MapPanel } from '@/shared/components/MapPanel';
import { EChartsAdapter } from '@/shared/chart/EChartsAdapter';
import { env } from '@/shared/config/env';
import { evaluate } from '@/shared/compute/evaluation';
import { freshness } from '@/shared/utils/date';
import type { PredictionPoint } from '@/shared/domain/types';
import { Skyline } from './Skyline';

function ForecastStrip({ points }: { points: PredictionPoint[] }) {
  const { local } = useStation();
  const values = points.map((p) => p.value);
  const min = Math.min(...values),
    span = Math.max(1, Math.max(...values) - min);
  const y = (v: number) => 42 - ((v - min) / span) * 31;
  const width = points.length * 100;
  const line = values.map((v, i) => 50 + i * 100 + ',' + y(v)).join(' ');
  return (
    <div className="strip">
      <div>
        {points.map((p) => (
          <time key={p.timestamp} title={local.detailed(p.timestamp)}>
            {local.time(p.timestamp)}
          </time>
        ))}
      </div>
      <svg aria-hidden="true" viewBox={'0 0 ' + width + ' 56'} preserveAspectRatio="none">
        <defs>
          <linearGradient id="fade" x2="0" y2="1">
            <stop stopColor="#9573fa" stopOpacity=".26" />
            <stop offset="1" stopColor="#9573fa" stopOpacity="0" />
          </linearGradient>
        </defs>
        <polygon points={'50,56 ' + line + ' ' + (width - 50) + ',56'} fill="url(#fade)" />
        <polyline
          points={line}
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          vectorEffect="non-scaling-stroke"
          strokeLinejoin="round"
        />
      </svg>
      <div>
        {points.map((p) => (
          <b key={p.timestamp}>
            <i style={{ top: y(p.value) - 56 + 'px' }} />
            {p.value.toFixed(1)}
          </b>
        ))}
      </div>
    </div>
  );
}
export function DashboardPage() {
  const { city, station, metric, local, now, meta, lead, fixed, preset } = useStation();
  const { obs, history } = useReadings();
  const forward = useForward();
  const observed = (obs.data?.rows ?? []).filter((p) => p.quality === 'good');
  const past = history.data?.rows ?? [];
  const latest = observed.at(-1);
  const cadence = meta.data?.dataCadenceSeconds;
  const age = latest && freshness(latest.timestamp, now, cadence);
  const future = (forward.data?.rows ?? []).filter((p) => Date.parse(p.timestamp) > now);
  const issue = future[0]?.generatedAt;
  const model = past[0]?.modelVersion ?? meta.data?.modelVersion ?? 'Unspecified';
  const stats = evaluate(observed, past, {
    stationId: station.id,
    metric: metric.key,
    unit: metric.unit,
    lead,
    model,
    now
  });
  const [expanded, setExpanded] = useState(false);
  const excluded = history.data?.excluded ?? 0;
  const chartKey = JSON.stringify([city.id, station.id, metric.key, preset, fixed, lead]);
  const hidden = (obs.data?.rows.length ?? 0) - observed.length;
  const hasBounds = [...past, ...future].some((p) => p.lower !== undefined && p.upper !== undefined);
  return (
    <>
      <div className="summary-grid">
        <section className="panel latest">
          <Skyline />
          <div className="panel-heading">
            <h2>
              <Activity size={19} />
              {fixed === undefined ? 'Latest' : 'Last'} {metric.label}
            </h2>
            {age && (
              <span className={age.stale ? 'age late' : 'age'}>
                <i />
                {age.stale ? 'Stale · ' : ''}
                {age.age}
              </span>
            )}
          </div>
          {latest && (
            <>
              <div className="number">
                {latest.value.toFixed(1)} <span>{metric.unit}</span>
              </div>
              <p className="timestamp">
                <Clock3 size={15} />
                <time title={local.detailed(latest.timestamp)}>
                  {local.stamp(latest.timestamp)}
                </time> · {city.name}
              </p>
              <p className="small">
                {metric.averagingMinutes ? metric.averagingMinutes + ' min average' : ''}
                {metric.averagingMinutes && cadence ? ' · ' : ''}
                {cadence
                  ? 'Samples every ' + (cadence % 60 === 0 ? cadence / 60 + ' min' : cadence + 's')
                  : 'Cadence unknown'}
              </p>
            </>
          )}
          <Status query={obs} name="usable observations" empty={!latest} />
          {age?.stale && (
            <button className="retry" onClick={() => void obs.refetch()}>
              Retry observations
            </button>
          )}
        </section>
        <section className="panel outlook">
          <div className="panel-heading">
            <h2>
              <TrendingUp size={20} />
              Forecast{issue ? ' · Next 6 hours' : ''}
            </h2>
            {issue && (
              <span className="small" title={local.detailed(issue)}>
                Issued {local.time(issue)}
              </span>
            )}
          </div>
          {fixed !== undefined ? (
            <p>Resume the rolling window to see the latest forward run.</p>
          ) : !env.mock ? (
            <p>The HTTP API provides fixed-lead history only. A forward run is unavailable.</p>
          ) : (
            <>
              <Status query={forward} name="forward forecasts" empty={!issue} />
              {issue && freshness(issue, now, cadence).stale && (
                <p className="notice">
                  Stale run. <button onClick={() => void forward.refetch()}>Retry</button>
                </p>
              )}
              {issue && (
                <>
                  <div className="small">
                    {metric.label} · {metric.unit}
                  </div>
                  <ForecastStrip points={future} />
                </>
              )}
            </>
          )}
        </section>
      </div>
      <section className="panel trends">
        <div className="panel-heading">
          <h2>
            {metric.label} trends <span className="unit">({metric.unit})</span>
          </h2>
          <RangeControls />
        </div>
        <div className="legend">
          {!!observed.length && (
            <span>
              <i />
              Observed
            </span>
          )}
          {!!past.length && (
            <span>
              <i className="past" />
              Historical · {lead / 60}h lead
            </span>
          )}
          {!!future.length && (
            <span>
              <i className="future" />
              Forecast
            </span>
          )}
          {hasBounds && (
            <span>
              <i className="band" />
              Bounds
            </span>
          )}
        </div>
        <SeriesStatus query={history} name="historical forecasts" rows={past} excluded={excluded} />
        {(hidden > 0 || !!obs.data?.excluded) && (
          <p className="notice">
            {' '}
            {[
              hidden
                ? hidden +
                  ' flagged or unverified ' +
                  (hidden === 1 ? 'observation' : 'observations') +
                  ' hidden'
                : '',
              obs.data?.excluded ? obs.data.excluded + ' invalid or duplicate rows' : ''
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
        )}
        {observed.length + past.length + future.length > 0 && (
          <EChartsAdapter key={chartKey} observed={observed} history={past} future={future} />
        )}
        <div className="chart-footer">
          <span>Local time · {city.timezone}</span>
          <span>
            {obs.data && 'Observations retrieved ' + local.detailed(obs.data.retrieved)}
            {history.data && ' · History ' + local.time(history.data.retrieved)}
          </span>
        </div>
      </section>
      <details className="panel" onToggle={(e) => setExpanded(e.currentTarget.open)}>
        <summary>
          <ChartNoAxesCombined size={19} />
          Model diagnostics
          <ChevronDown size={17} />
        </summary>
        {expanded && (
          <div className="detail">
            <p>
              {env.mock ? 'Simulated scores for illustration only. ' : ''}
              {model} · {lead / 60}h lead · {stats.matched} matched · {stats.excluded + excluded}{' '}
              excluded
            </p>
            {model === 'Unspecified' && (
              <p>Model version unavailable. Historical forecasts are shown without scoring.</p>
            )}
            {stats.matched ? (
              <>
                <div className="stats">
                  {Object.entries({
                    MAE: stats.mae,
                    RMSE: stats.rmse,
                    Bias: stats.bias,
                    MAPE: stats.mape
                  }).map(
                    ([key, v]) =>
                      v !== null && (
                        <div key={key}>
                          {key}
                          <b>
                            {v.toFixed(2)} {key === 'MAPE' ? '%' : metric.unit}
                          </b>
                        </div>
                      )
                  )}
                </div>
                <p>
                  Residuals and bias use observed minus predicted.{' '}
                  {stats.zeroExclusions !== null
                    ? 'MAPE excludes ' + stats.zeroExclusions + ' zero observations.'
                    : 'MAPE omitted for this metric.'}
                </p>
                <EChartsAdapter
                  key={chartKey}
                  observed={[]}
                  history={[]}
                  future={[]}
                  residual={stats.residuals.map((r) => ({ timestamp: r.timestamp, value: r.residual }))}
                />
              </>
            ) : (
              <p>No matched observations</p>
            )}
          </div>
        )}
      </details>
      <details className="panel" id="map">
        <summary>
          <Map size={19} />
          Station map
          <ChevronDown size={17} />
        </summary>
        <MapPanel />
      </details>
    </>
  );
}
