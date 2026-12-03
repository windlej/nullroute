<script lang="ts">
  import type { MapRow } from '../state/map.svelte.ts';
  import { HEALTH_MARK } from '../state/map.svelte.ts';
  import { preferences } from '../state/preferences.svelte.ts';
  import { strings } from '../strings.ts';
  import { focus, setFocus, setFocusGraph } from '../state/focus.svelte.ts';
  import { propagation } from '../state/propagation.svelte.ts';
  import { mapEvents, stampText, durationText } from '../state/map-events.svelte.ts';

  let { rows, selectedId, onselect, onpick = onselect, onenter = onpick, onopen }: {
    rows: MapRow[]; selectedId: string | null;
    /** Arrow keys move the selection. */
    onselect: (id: string) => void;
    /** A click chooses the concept (MAP-12a). */
    onpick?: (id: string) => void;
    /** Enter on a row (MAP-12c). */
    onenter?: (id: string) => void;
    /** Double-click opens the concept page. */
    onopen: (id: string) => void;
  } = $props();
  const text = (v: { themed: string; plain: string }) => (preferences.plainLabels ? v.plain : v.themed);

  let body: HTMLTableSectionElement | undefined = $state();

  // The focus state works over every concept and prerequisite link in the map (MAP-08).
  $effect(() => {
    setFocusGraph(rows.map((r) => r.id), rows.flatMap((r) => r.prereqs.map((p) => ({ from: p.id, to: r.id }))));
  });
  const relLabel = { prereq: strings.grid.relPrereq, dependent: strings.grid.relDependent } as const;
  const clearedOf = $derived(Object.fromEntries(mapEvents.cleared.map((c) => [c.target, c.openMs])));

  function move(delta: number | 'first' | 'last'): void {
    if (rows.length === 0) return;
    const i = rows.findIndex((r) => r.id === selectedId);
    const next = delta === 'first' ? 0 : delta === 'last' ? rows.length - 1 : Math.min(rows.length - 1, Math.max(0, (i < 0 ? 0 : i) + delta));
    const id = rows[next]!.id;
    onselect(id);
    queueMicrotask(() => body?.querySelector<HTMLElement>(`[data-id="${CSS.escape(id)}"]`)?.focus());
  }

  function key(e: KeyboardEvent, id: string): void {
    if (e.key === 'ArrowDown') { e.preventDefault(); move(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
    else if (e.key === 'Home') { e.preventDefault(); move('first'); }
    else if (e.key === 'End') { e.preventDefault(); move('last'); }
    else if (e.key === 'Enter') { e.preventDefault(); onenter(id); }
  }
</script>

<div class="table-wrap">
  <table role="grid" aria-label={text(strings.grid.caption)} aria-describedby="grid-keys" class="concept-table">
    <thead>
      <tr>
        <th scope="col">{text(strings.grid.concept)}</th>
        <th scope="col">{text(strings.grid.health)}</th>
        <th scope="col">{text(strings.grid.mastery)}</th>
        <th scope="col">{text(strings.grid.due)}</th>
        <th scope="col">{text(strings.grid.prerequisites)}</th>
      </tr>
    </thead>
    <tbody bind:this={body}>
      {#each rows as r (r.id)}
        <tr
          data-id={r.id}
          data-testid="concept-row"
          tabindex={selectedId === r.id || (selectedId === null && r === rows[0]) ? 0 : -1}
          aria-selected={selectedId === r.id}
          class:selected={selectedId === r.id}
          onclick={() => onpick(r.id)}
          ondblclick={() => onopen(r.id)}
          onkeydown={(e) => key(e, r.id)}
          onmouseenter={() => setFocus(r.id)}
          onmouseleave={() => setFocus(null)}
          onfocus={() => setFocus(r.id)}
          onblur={() => setFocus(null)}
          data-rel={focus.relation[r.id]}
          data-dim={focus.level[r.id] ?? 0}
          data-held={r.id in propagation.held}
        >
          <td class="c-title"><span data-testid="concept-title">{r.title}</span>{#if focus.relation[r.id] === 'prereq' || focus.relation[r.id] === 'dependent'}<span class="rel-tag" data-testid="rel-tag">{text(relLabel[focus.relation[r.id] as 'prereq' | 'dependent'])}</span>{/if}{#if mapEvents.stamps[r.id] && !(r.id in propagation.held)}<span class="stamp" data-testid="stamp">{stampText(mapEvents.stamps[r.id]!)}</span>{/if}{#if r.id in clearedOf}<span class="sticker cleared-tag" data-testid="cleared">{text(strings.events.cleared)} {durationText(clearedOf[r.id]!)}</span>{/if}{#if r.ladder.misconception}<span class="tag misconception-tag" data-testid="misconception">{text(strings.node.misconception)}</span>{/if}<span class="c-meta">{r.domain} · {text(strings.grid.stage)} {r.stage}</span></td>
          <td data-testid="health" data-health={r.health}><span class={`mark health-${r.health}`} aria-hidden="true">{HEALTH_MARK[r.health]}</span> {text(strings.health[r.health])}</td>
          <td data-testid="mastery">{r.M.toFixed(2)}</td>
          <td data-testid="due">{r.due}</td>
          <td data-testid="prereqs">
            {#if r.prereqs.length === 0}
              {text(strings.grid.none)}
            {:else}
              <ul>
                {#each r.prereqs as p (p.id)}
                  <li data-testid="prereq-link" data-health={p.health}>{p.title}: <span class={`mark health-${p.health}`} aria-hidden="true">{HEALTH_MARK[p.health]}</span> {text(strings.health[p.health])}{#if `${p.id}>${r.id}` in clearedOf} <span class="sticker cleared-tag" data-testid="cleared">{text(strings.events.cleared)} {durationText(clearedOf[`${p.id}>${r.id}`]!)}</span>{/if}</li>
                {/each}
              </ul>
            {/if}
          </td>
        </tr>
      {/each}
    </tbody>
  </table>
</div>
