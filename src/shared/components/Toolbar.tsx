import {
  MapPin,
  RadioTower,
  Wind,
  ChevronDown,
  Pause,
  Play,
  Map as MapIcon,
  type LucideIcon
} from 'lucide-react';
import { useAppState } from '@/app/selection';
import { Status } from './Status';
import { presets } from '../utils/date';
function Field({
  label,
  icon: Icon,
  id,
  options,
  onSelect
}: {
  label: string;
  icon: LucideIcon;
  id?: string;
  options?: { id: string; name: string }[];
  onSelect: (v: string) => void;
}) {
  return (
    <label className="field">
      <Icon size={19} />
      <span>{label}</span>
      <select
        aria-label={label}
        value={id ?? ''}
        onChange={(e) => onSelect(e.target.value)}
        disabled={!options?.length}
      >
        {options?.map((o) => (
          <option key={o.id} value={o.id}>
            {o.name}
          </option>
        ))}
      </select>
      <ChevronDown size={16} />
    </label>
  );
}
export function Toolbar({ dashboard }: { dashboard: boolean }) {
  const s = useAppState();
  return (
    <>
      <div className="toolbar">
        <Field
          label="City"
          icon={MapPin}
          id={s.city?.id}
          options={s.cities.data}
          onSelect={s.chooseCity}
        />
        <Field
          label="Station"
          icon={RadioTower}
          id={s.station?.id}
          options={s.stations.data}
          onSelect={s.chooseStation}
        />
        <Field
          label="Metric"
          icon={Wind}
          id={s.metric?.key}
          options={s.metrics.data?.map((m) => ({ id: m.key, name: m.label }))}
          onSelect={s.chooseMetric}
        />
        {dashboard && s.station && s.metric && (
          <button
            className="map-link"
            onClick={() => {
              const map = document.querySelector<HTMLDetailsElement>('#map');
              if (map) {
                map.open = true;
                map.scrollIntoView();
                map.querySelector('summary')?.focus();
              }
            }}
          >
            <MapIcon size={17} />
            Station map
          </button>
        )}
      </div>
      <Status query={s.cities} name="cities" empty={!s.city} />
      {s.city && <Status query={s.stations} name="stations" empty={!s.station} />}
      <Status query={s.metrics} name="metrics" empty={!s.metric} />
      <Status query={s.meta} name="sampling and model metadata" />
    </>
  );
}
export function RangeControls({ health = false }: { health?: boolean }) {
  const s = useAppState();
  return (
    <div className="range">
      <div className="segments" role="group" aria-label="History window">
        {Object.keys(presets).map((p) => (
          <button
            key={p}
            aria-pressed={p === s.preset}
            onClick={() => s.setPreset(p as keyof typeof presets)}
          >
            {p}
          </button>
        ))}
      </div>
      <button
        className="freeze"
        aria-label={s.fixed === undefined ? 'Freeze window' : 'Resume rolling window'}
        title={s.fixed === undefined ? 'Freeze window' : 'Resume rolling window'}
        onClick={s.toggleFixed}
      >
        {s.fixed === undefined ? <Pause size={15} /> : <Play size={15} />}
      </button>
      {!health && (
        <label className="lead">
          Past lead{' '}
          <select
            aria-label="Historical forecast lead"
            value={s.lead}
            onChange={(e) => s.setLead(Number(e.target.value))}
          >
            {[1, 3, 24].map((h) => (
              <option key={h} value={h * 60}>
                {h}h
              </option>
            ))}
          </select>
        </label>
      )}
    </div>
  );
}
