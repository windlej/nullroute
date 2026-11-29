<script lang="ts">
  // Forecast scrubber (MAP-10): 0 to 90 days ahead, assuming no further reviews. The label gives the date and
  // the projected outage count; list and scene show the projected state.
  import { forecastState, projection, isoDay, FORECAST_MAX_DAYS } from '../state/forecast.svelte.ts';
  import { forecastSource } from '../state/map.svelte.ts';
  import { outages } from '../state/outages.svelte.ts';
  import { preferences } from '../state/preferences.svelte.ts';
  import { strings } from '../strings.ts';

  const text = (v: { themed: string; plain: string }) => (preferences.plainLabels ? v.plain : v.themed);
  const p = $derived(projection());
  const at = $derived(p?.at ?? forecastSource()?.now ?? Date.now());
  const count = $derived(forecastState.days === 0 ? outages.active.length : (p?.outages ?? outages.active.length));
</script>

<div class="forecast" data-testid="forecast">
  <label class="forecast-label" for="forecast-range">{text(strings.forecast.label)}</label>
  <input
    id="forecast-range" type="range" min="0" max={FORECAST_MAX_DAYS} step="1" bind:value={forecastState.days}
    aria-valuetext={`${forecastState.days} ${text(strings.forecast.days)}, ${isoDay(at)}, ${count} ${text(strings.forecast.outages)}`}
    data-testid="forecast-range"
  />
  <output for="forecast-range" class="forecast-readout" data-testid="forecast-readout" data-days={forecastState.days}>
    <span>+{forecastState.days} {text(strings.forecast.daysShort)}</span>
    <span data-testid="forecast-date">{isoDay(at)}</span>
    <span data-hot={count > 0}><b data-testid="forecast-outages">{count}</b> {text(strings.forecast.outages)}</span>
  </output>
</div>
