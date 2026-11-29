<script lang="ts">
  import { loadBundle } from '../../content/loader.ts';
  import { map, loadMap } from '../state/map.svelte.ts';
  import { outages } from '../state/outages.svelte.ts';
  import { preferences } from '../state/preferences.svelte.ts';
  import { strings } from '../strings.ts';
  import type { Bundle } from '../../core/schema/index.ts';

  const text = (v: { themed: string; plain: string }) => (preferences.plainLabels ? v.plain : v.themed);
  let bundle = $state<Bundle | null>(null);

  $effect(() => {
    void loadMap();
    void loadBundle().then((b) => { bundle = b; }).catch(() => { /* the map status reports the failure */ });
  });

  const titleOf = (id: string) => bundle?.concepts.find((c) => c.id === id)?.title ?? id;
  const dueOf = (id: string) => map.rows.find((r) => r.id === id)?.due ?? 0;
  const labsOf = (id: string) => bundle?.labs.filter((l) => l.concepts.includes(id)) ?? [];
  const hasRubric = (id: string) => (bundle?.concepts.find((c) => c.id === id)?.rubric?.key_points.length ?? 0) > 0;
  /** The concepts an outage involves: the node, or both ends of the link. */
  const concepts = (o: { kind: 'link' | 'node'; target: string }) => (o.kind === 'link' ? o.target.split('>') : [o.target]);
  const largest = $derived(outages.active.reduce((m, o) => Math.max(m, o.blastRadius), 0));
</script>

<section>
  <h2 class="display">{text(strings.outages.title)}</h2>
  {#if map.status === 'error'}
    <div class="panel" role="alert">
      <p>{text(strings.outages.loadError.what)}</p>
      <p>{text(strings.outages.loadError.where)}</p>
      <p>{text(strings.outages.loadError.fix)}</p>
    </div>
  {:else if map.status === 'ready' && bundle}
    <p role="status" data-testid="outage-summary">{outages.active.length} {text(strings.outages.count)}, {text(strings.outages.largest)} {largest}</p>
    {#if outages.active.length === 0}
      <div class="panel">
        <p>{text(strings.outages.empty.text)}</p>
        <a href="#/grid">{text(strings.outages.empty.action)}</a>
      </div>
    {:else}
      <ol class="outage-list">
        {#each outages.active as o (o.key)}
          <li class="panel outage" data-testid="outage" data-blast={o.blastRadius}>
            <h3>
              {text(o.kind === 'link' ? strings.outages.kindLink : strings.outages.kindNode)}:
              {concepts(o).map(titleOf).join(' > ')}
            </h3>
            <p>{text(strings.outages.blast)}: <span data-testid="blast">{o.blastRadius}</span></p>
            <h4>{text(strings.outages.fix)}</h4>
            <ul>
              {#each concepts(o) as c (c)}
                <li>
                  <span>{titleOf(c)}</span>
                  <a href={`#/review/${c}`}>{text(strings.outages.review)} ({dueOf(c)} {text(strings.outages.due)})</a>
                  {#each labsOf(c) as l (l.id)}
                    <a href={`#/lab/${l.id}`}>{text(strings.outages.lab)}: {l.title}</a>
                  {/each}
                  {#if hasRubric(c)}
                    <a href={`#/teachback/${c}`}>{text(strings.outages.teachback)}</a>
                  {/if}
                </li>
              {/each}
            </ul>
          </li>
        {/each}
      </ol>
    {/if}
  {/if}
</section>
