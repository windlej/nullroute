<script lang="ts">
  import WindowFrame from '../components/WindowFrame.svelte';
  import ZoomControl from '../components/ZoomControl.svelte';
  import ForecastScrubber from '../components/ForecastScrubber.svelte';
  import { forecastState, projectedRows } from '../state/forecast.svelte.ts';
  import { propagatedRows } from '../state/propagation.svelte.ts';
  import { visibleIds } from '../state/selection.svelte.ts';
  import ConceptTable from '../components/ConceptTable.svelte';
  import NodeConsole, { nodeConsole } from '../components/NodeConsole.svelte';
  import { map, loadMap, select } from '../state/map.svelte.ts';
  import { outages } from '../state/outages.svelte.ts';
  import { layout, trackFree } from '../state/layout.svelte.ts';
  import { preferences } from '../state/preferences.svelte.ts';
  import { strings } from '../strings.ts';

  const text = (v: { themed: string; plain: string }) => (preferences.plainLabels ? v.plain : v.themed);
  const shown = $derived(propagatedRows(projectedRows(map.rows)).filter((r) => visibleIds().has(r.id)));
  const titleOf = $derived(Object.fromEntries(map.rows.map((r) => [r.id, r.title])));
  const dueOf = $derived(Object.fromEntries(map.rows.map((r) => [r.id, r.due])));
  $effect(() => { void loadMap(); });
  let consoleRef: ReturnType<typeof NodeConsole> | undefined = $state();
  /** Click or scene pick selects and opens the console; Enter also moves focus into it (MAP-12c). */
  function pick(id: string): void { select(id); nodeConsole.open = true; }
  function enter(id: string): void { pick(id); queueMicrotask(() => consoleRef?.focusFirst()); }
</script>

<!-- Windows float over the full-bleed scene (MAP-11). The middle column is left free for the graph. -->
<section class="grid-view" data-scene-open={layout.sceneOpen}>
  {#if map.status === 'loading'}
    <p class="wide">{text(strings.grid.loading)}</p>
  {:else if map.status === 'error'}
    <div class="panel" role="alert">
      <p>{text(strings.grid.loadError.what)}</p>
      <p>{text(strings.grid.loadError.where)}</p>
      <p>{text(strings.grid.loadError.fix)}</p>
    </div>
  {:else if map.rows.length === 0}
    <WindowFrame title={text(strings.grid.title)} level={2}>
      <p>{text(strings.grid.empty.text)}</p>
      <p>{text(strings.grid.empty.action)}</p>
    </WindowFrame>
  {:else}
    <p id="grid-keys" class="sr-only">{text(strings.grid.keys)}</p>
    {#if layout.narrow}
      <div class="view-switch segmented" role="group" aria-label={text(strings.zoom.viewSwitch)}>
        <button type="button" aria-pressed={!layout.sceneOpen} onclick={() => (layout.sceneOpen = false)}>{text(strings.zoom.list)}</button>
        <button type="button" aria-pressed={layout.sceneOpen} onclick={() => (layout.sceneOpen = true)}>{text(strings.zoom.scene)}</button>
      </div>
    {/if}
    <div class="col-left">
      <WindowFrame title={text(strings.grid.title)} level={2} class="list-window">
        {#snippet extra()}{#if forecastState.days > 0}<span class="sticker" data-testid="forecast-sticker">{text(strings.forecast.sticker)} +{forecastState.days}</span> {/if}{shown.length} / {map.rows.length}{/snippet}
        <ConceptTable rows={shown} selectedId={map.selectedId} onselect={select} onpick={pick} onenter={enter} onopen={(id) => { location.hash = `#/concept/${id}`; }} />
      </WindowFrame>
    </div>
    <div class="free-area" aria-hidden="true" {@attach trackFree}></div>
    <div class="col-right">
      <NodeConsole bind:this={consoleRef} />
      <WindowFrame title={text(strings.zoom.filters)} class="filters-window">
        <ZoomControl shown={shown.length} />
        <ForecastScrubber />
      </WindowFrame>
      <WindowFrame title={text(strings.outages.title)} class="outages-window" testid="grid-outages">
        {#snippet extra()}<span class="count-badge" data-hot={outages.incidents.length > 0}>{outages.incidents.length}</span>{/snippet}
        {#if outages.incidents.length === 0}
          <p>{text(strings.outages.empty.text)}</p>
        {:else}
          <!-- Incidents, as on the Outages view (MAP-14): root, blast radius, outage count, and the first fix. -->
          <ol class="mini-outages">
            {#each outages.incidents as inc, n (inc.key)}
              <li data-testid="mini-incident">
                <span class="outage-no">{String(n + 1).padStart(2, '0')}</span>
                <span class="mini-title">{text(strings.outages.incident)}: {inc.roots.map((c) => titleOf[c] ?? c).join(', ')} · {inc.members.length} {text(strings.outages.outagesLabel)} · {text(inc.state === 'working' ? strings.outages.stateWorking : strings.outages.stateOpen)}</span>
                <span class="mini-blast">{text(strings.outages.blast)} <b>{inc.blastRadius}</b></span>
                <a class="button primary" href={`#/review/${inc.causes[0]}`}>{text(strings.outages.review)} ({dueOf[inc.causes[0]!] ?? 0} {text(strings.outages.due)})</a>
              </li>
            {/each}
          </ol>
        {/if}
      </WindowFrame>
    </div>
  {/if}
</section>
