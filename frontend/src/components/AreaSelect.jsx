import { useEffect, useState } from 'react';
import { api } from '../lib/api';

let cache;

function loadAreas() {
  if (!cache) {
    cache = api
      .areas()
      .then((data) => data.areas)
      .catch((err) => {
        cache = undefined;
        throw err;
      });
  }
  return cache;
}

/** A dropdown of the areas MtaaWorks knows, so distances can be worked out. */
export default function AreaSelect({ label = 'Location', name, value, onChange, error, required = false, placeholder = 'Choose your area' }) {
  const [areas, setAreas] = useState([]);

  useEffect(() => {
    let active = true;
    loadAreas()
      .then((list) => active && setAreas(list))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const known = areas.includes(value);

  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-sm font-semibold text-ink">{label}</span>
      <select
        name={name}
        value={value || ''}
        onChange={onChange}
        required={required}
        className="min-h-12 w-full rounded-xl border border-line bg-surface px-4 text-ink focus-visible:outline-2 focus-visible:outline-brand"
      >
        <option value="">{placeholder}</option>
        {value && areas.length > 0 && !known && <option value={value}>{value} (not on the list)</option>}
        {areas.map((area) => (
          <option key={area} value={area}>
            {area}
          </option>
        ))}
      </select>
      {error && <span className="text-sm text-danger">{error}</span>}
    </label>
  );
}
