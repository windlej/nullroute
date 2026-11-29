<script lang="ts">
  import { view, setLevel, setDomain } from '../state/selection.svelte.ts';
  import { map } from '../state/map.svelte.ts';
  import { preferences } from '../state/preferences.svelte.ts';
  import { strings } from '../strings.ts';

  let { shown }: { shown: number } = $props();
  const text = (v: { themed: string; plain: string }) => (preferences.plainLabels ? v.plain : v.themed);
  const levels = [
    { id: 'all', label: strings.zoom.all },
    { id: 'domain', label: strings.zoom.domain },
    { id: 'concept', label: strings.zoom.concept },
  ] as const;
  const domains = $derived([...new Set(map.rows.map((r) => r.domain))].sort());
</script>

<div class="zoom-control">
  <div role="group" aria-label={text(strings.zoom.group)}>
    {#each levels as l (l.id)}
      <button type="button" aria-pressed={view.level === l.id} onclick={() => setLevel(l.id)}>{text(l.label)}</button>
    {/each}
  </div>
  <label>
    {text(strings.zoom.domainFilter)}
    <select value={view.domain} disabled={view.level !== 'domain'} onchange={(e) => setDomain(e.currentTarget.value)}>
      {#each domains as d (d)}<option value={d}>{d}</option>{/each}
    </select>
  </label>
  <output data-testid="shown-count">{shown} {text(strings.zoom.shown)}</output>
</div>
