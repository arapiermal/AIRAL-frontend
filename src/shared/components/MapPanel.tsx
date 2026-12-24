import { useState } from 'react';
import { MapPin, RadioTower } from 'lucide-react';
import { useStation } from '@/app/selection';

// Retain the schematic city/station markers without implying geographic positions.
// React renders all API names as text, including names that look like markup.
export function MapPanel() {
  const { cities, city, stations, station } = useStation();
  const [coordinates, setCoordinates] = useState(true);
  return (
    <div className="schematic">
      <div className="panel-heading">
        <p>Station network · Schematic, not to scale</p>
        <label>
          <input
            type="checkbox"
            checked={coordinates}
            onChange={(e) => setCoordinates(e.target.checked)}
          />{' '}
          Coordinates
        </label>
      </div>
      <ul>
        {cities.data?.map((c) => (
          <li key={c.id}>
            <span className={c.id === city.id ? 'selected' : ''}>
              <MapPin size={17} />
              {c.name}
            </span>
            {c.id === city.id && (
              <ul>
                {stations.data?.map((s) => (
                  <li key={s.id}>
                    <span className={s.id === station.id ? 'selected' : ''}>
                      <RadioTower size={17} />
                      {s.name}
                      {coordinates && (
                        <small>
                          {s.lat.toFixed(4)}, {s.lon.toFixed(4)}
                        </small>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
