// Forecast scrubber state (MAP-10). The projection is computed by the pure core function; nothing is written.
import { forecast, FORECAST_MAX_DAYS, type Projection } from '../../core/scoring/forecast.ts';
import { forecastSource, type MapRow } from './map.svelte.ts';

export { FORECAST_MAX_DAYS };
export const forecastState = $state({ days: 0 });

let cache: { src: unknown; days: number; p: Projection } | null = null;

/** The projection at now plus the scrubber's days, or null at 0 days or before the map loads. */
export function projection(): Projection | null {
  const src = forecastSource();
  const days = forecastState.days;
  if (!src) return null;
  if (cache && cache.src === src && cache.days === days) return cache.p;
  const p = forecast(src, days);
  cache = { src, days, p };
  return p;
}

/** Rows with projected health, mastery, and link health while the scrubber is past 0 days. */
export function projectedRows(rows: MapRow[]): MapRow[] {
  if (forecastState.days === 0) return rows;
  const p = projection();
  if (!p) return rows;
  const link = Object.fromEntries(p.links.map((l) => [`${l.from}>${l.to}`, l]));
  return rows.map((r) => ({
    ...r,
    health: p.nodes[r.id]?.health ?? r.health,
    M: p.nodes[r.id]?.M ?? r.M,
    prereqs: r.prereqs.map((q) => {
      const l = link[`${q.id}>${r.id}`];
      return { ...q, health: l?.health ?? q.health, H: l?.H ?? q.H };
    }),
  }));
}

/** Local calendar date, YYYY-MM-DD. */
const dayFormat = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' });
export function isoDay(t: number): string {
  return dayFormat.format(t);
}
