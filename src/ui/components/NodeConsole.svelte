<script lang="ts" module>
  /** Open while the user has chosen a concept by click, scene pick, or Enter (MAP-12a, MAP-12c). */
  export const nodeConsole = $state({ open: false });
</script>

<script lang="ts">
  // Node console (MAP-12): the selected concept's state and the three actions, opened from the scene or the list.
  import WindowFrame from './WindowFrame.svelte';
  import FlipNumber from './FlipNumber.svelte';
  import { map, HEALTH_MARK } from '../state/map.svelte.ts';
  import { outages } from '../state/outages.svelte.ts';
  import { isoDay } from '../state/forecast.svelte.ts';
  import { relatedSet } from '../../core/graph/related.ts';
  import { loadBundle } from '../../content/loader.ts';
  import { preferences } from '../state/preferences.svelte.ts';
  import { strings } from '../strings.ts';
  import type { Bundle } from '../../core/schema/index.ts';

  const text = (v: { themed: string; plain: string }) => (preferences.plainLabels ? v.plain : v.themed);
  let bundle = $state.raw<Bundle | null>(null);
  let body: HTMLDivElement | undefined = $state();
  $effect(() => { void loadBundle().then((b) => { bundle = b; }).catch(() => { /* the map status reports it */ }); });

  const row = $derived(map.rows.find((r) => r.id === map.selectedId) ?? null);
  const links = $derived(map.rows.flatMap((r) => r.prereqs.map((p) => ({ from: p.id, to: r.id }))));
  const blast = $derived(row ? relatedSet(row.id, links).dependents.size : 0);
  const titleOf = $derived(Object.fromEntries(map.rows.map((r) => [r.id, r.title])));
  const involved = $derived(row ? outages.active.filter((o) => (o.kind === 'node' ? o.target === row.id : o.target.split('>').includes(row.id))) : []);
  const labs = $derived(row && bundle ? bundle.labs.filter((l) => l.concepts.includes(row.id)) : []);
  const hasRubric = $derived(row && bundle ? (bundle.concepts.find((c) => c.id === row.id)?.rubric?.key_points.length ?? 0) > 0 : false);
  const parts = $derived(row ? [
    { id: 'R', label: strings.node.r, v: row.R },
    { id: 'L', label: strings.node.l, v: row.L },
    { id: 'T', label: strings.node.t, v: row.T },
  ] : []);
  const pct = (v: number) => `${Math.round(v * 100)}%`;

  /** Moves focus to the first action, for Enter on a row (MAP-12c). */
  export function focusFirst(): void {
    queueMicrotask(() => body?.querySelector<HTMLElement>('[data-action]')?.focus());
  }

  function close(): void {
    const id = map.selectedId;
    nodeConsole.open = false;
    if (id) queueMicrotask(() => document.querySelector<HTMLElement>(`[data-testid="concept-row"][data-id="${CSS.escape(id)}"]`)?.focus());
  }
</script>

{#if nodeConsole.open && row}
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="node-console-wrap" bind:this={body} onkeydown={(e) => { if (e.key === 'Escape') { e.preventDefault(); close(); } }}>
    <WindowFrame title={`${text(strings.node.title)}: ${row.title}`} class="node-console" testid="node-console">
      {#snippet extra()}<button type="button" class="wclose" data-testid="node-console-close" onclick={close}>{text(strings.node.close)}</button>{/snippet}
      <dl class="node-facts">
        <dt>{text(strings.grid.health)}</dt>
        <dd data-testid="node-health" data-health={row.health}><span class={`mark health-${row.health}`} aria-hidden="true">{HEALTH_MARK[row.health]}</span> {text(strings.health[row.health])}</dd>
        <dt>{text(strings.grid.mastery)}</dt>
        <dd data-testid="node-mastery"><FlipNumber value={Number(row.M.toFixed(2))} /></dd>
        {#each parts as p (p.id)}
          <dt>{text(p.label)}</dt>
          <dd data-testid={`node-${p.id}`}>
            {#if p.v === null}
              {text(strings.grid.none)}
            {:else}
              <span class="meter" aria-hidden="true"><span class="meter-fill" style:width={pct(p.v)}></span></span>
              <span>{p.v.toFixed(2)}</span>
            {/if}
          </dd>
        {/each}
        <dt>{text(strings.grid.due)}</dt>
        <dd data-testid="node-due"><FlipNumber value={row.due} /> {text(strings.node.cards)}</dd>
        <dt>{text(strings.outages.blast)}</dt>
        <dd data-testid="node-blast">{blast} {text(strings.node.concepts)}</dd>
        <dt>{text(strings.outages.title)}</dt>
        <dd data-testid="node-outages">
          {#if involved.length === 0}
            {text(strings.grid.none)}
          {:else}
            <ul>
              {#each involved as o (o.key)}
                <li>{text(o.kind === 'link' ? strings.outages.kindLink : strings.outages.kindNode)}: {(o.kind === 'link' ? o.target.split('>') : [o.target]).map((c) => titleOf[c] ?? c).join(' > ')}</li>
              {/each}
            </ul>
          {/if}
        </dd>
        <dt>{text(strings.node.ladder)}</dt>
        <dd data-testid="node-ladder" data-due={row.ladder.due}>
          {#if row.ladder.step === null}
            {text(strings.node.notStarted)}
          {:else}
            {text(strings.node.step)} {row.ladder.step} {text(strings.node.daysShort)}, {text(strings.node.next)} {isoDay(row.ladder.next!)}
            {#if row.ladder.due}<span class="tag">{text(strings.node.dueTag)}</span>{/if}
          {/if}
          {#if row.ladder.misconception}<span class="tag misconception-tag" data-testid="node-misconception">{text(strings.node.misconception)}</span>{/if}
        </dd>
      </dl>
      <div class="node-actions" role="group" aria-label={text(strings.node.actions)}>
        <a class="button primary" data-action href={`#/review/${row.id}`}>{text(strings.node.review)} ({row.due} {text(strings.outages.due)})</a>
        {#each labs as l (l.id)}
          <a class="button" data-action href={`#/lab/${l.id}`}>{text(strings.node.lab)}: {l.title}</a>
        {/each}
        {#if hasRubric}
          <a class="button" data-action href={`#/teachback/${row.id}`}>{text(strings.node.teachback)}{#if row.ladder.due} ({text(strings.node.dueTag)}){/if}</a>
        {/if}
        <a class="button" data-action href={`#/concept/${row.id}`}>{text(strings.node.concept)}</a>
      </div>
    </WindowFrame>
  </div>
{/if}
