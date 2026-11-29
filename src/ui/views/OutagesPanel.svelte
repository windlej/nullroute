<script lang="ts">
  import WindowFrame from '../components/WindowFrame.svelte';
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

<section class="sheet outages-sheet">
  {#if map.status === 'error'}
    <div class="panel wide" role="alert">
      <p>{text(strings.outages.loadError.what)}</p>
      <p>{text(strings.outages.loadError.where)}</p>
      <p>{text(strings.outages.loadError.fix)}</p>
    </div>
  {:else}
    <WindowFrame title={text(strings.outages.title)} level={2} class="wide">
      {#if map.status === 'ready' && bundle}
        <p role="status" data-testid="outage-summary">{outages.active.length} {text(strings.outages.count)}, {text(strings.outages.largest)} {largest}</p>
        {#if outages.active.length === 0}
          <p>{text(strings.outages.empty.text)}</p>
          <a class="button" href="#/grid">{text(strings.outages.empty.action)}</a>
        {/if}
      {/if}
    </WindowFrame>
    {#if map.status === 'ready' && bundle && outages.active.length > 0}
      <ol class="outage-list wide">
        {#each outages.active as o, n (o.key)}
          <li data-testid="outage" data-blast={o.blastRadius}>
            <WindowFrame title={`${text(o.kind === 'link' ? strings.outages.kindLink : strings.outages.kindNode)}: ${concepts(o).map(titleOf).join(' > ')}`} class="outage">
              {#snippet extra()}<span class="outage-no">{String(n + 1).padStart(2, '0')}</span>{/snippet}
              <p class="blast-line">{text(strings.outages.blast)}: <span class="bignum" data-testid="blast">{o.blastRadius}</span></p>
              <h4>{text(strings.outages.fix)}</h4>
              <ul class="fixes">
                {#each concepts(o) as c (c)}
                  <li>
                    <span class="fix-concept">{titleOf(c)}</span>
                    <a class="button primary" href={`#/review/${c}`}>{text(strings.outages.review)} ({dueOf(c)} {text(strings.outages.due)})</a>
                    {#each labsOf(c) as l (l.id)}
                      <a class="button" href={`#/lab/${l.id}`}>{text(strings.outages.lab)}: {l.title}</a>
                    {/each}
                    {#if hasRubric(c)}
                      <a class="button" href={`#/teachback/${c}`}>{text(strings.outages.teachback)}</a>
                    {/if}
                  </li>
                {/each}
              </ul>
            </WindowFrame>
          </li>
        {/each}
      </ol>
    {/if}
  {/if}
</section>
