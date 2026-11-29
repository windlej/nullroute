<script lang="ts">
  import SceneCanvas from '../components/SceneCanvas.svelte';
  import ZoomControl from '../components/ZoomControl.svelte';
  import { visibleIds } from '../state/selection.svelte.ts';
  import ConceptTable from '../components/ConceptTable.svelte';
  import { map, loadMap, select } from '../state/map.svelte.ts';
  import { preferences } from '../state/preferences.svelte.ts';
  import { strings } from '../strings.ts';

  const text = (v: { themed: string; plain: string }) => (preferences.plainLabels ? v.plain : v.themed);
  const shown = $derived(map.rows.filter((r) => visibleIds().has(r.id)));
  $effect(() => { void loadMap(); });
</script>

<section>
  <h2 class="display">{text(strings.grid.title)}</h2>
  {#if map.status === 'loading'}
    <p>{text(strings.grid.loading)}</p>
  {:else if map.status === 'error'}
    <div class="panel" role="alert">
      <p>{text(strings.grid.loadError.what)}</p>
      <p>{text(strings.grid.loadError.where)}</p>
      <p>{text(strings.grid.loadError.fix)}</p>
    </div>
  {:else if map.rows.length === 0}
    <div class="panel">
      <p>{text(strings.grid.empty.text)}</p>
      <p>{text(strings.grid.empty.action)}</p>
    </div>
  {:else}
    <p id="grid-keys" class="sr-only">{text(strings.grid.keys)}</p>
    <ZoomControl shown={shown.length} />
    <ConceptTable rows={shown} selectedId={map.selectedId} onselect={select} onopen={(id) => { location.hash = `#/concept/${id}`; }} />
    <SceneCanvas />
  {/if}
</section>
