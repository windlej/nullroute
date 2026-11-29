<script lang="ts">
  import type { MapRow } from '../state/map.svelte.ts';
  import { HEALTH_MARK } from '../state/map.svelte.ts';
  import { preferences } from '../state/preferences.svelte.ts';
  import { strings } from '../strings.ts';

  let { rows, selectedId, onselect, onopen }: {
    rows: MapRow[]; selectedId: string | null; onselect: (id: string) => void; onopen: (id: string) => void;
  } = $props();
  const text = (v: { themed: string; plain: string }) => (preferences.plainLabels ? v.plain : v.themed);

  let body: HTMLTableSectionElement | undefined = $state();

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
    else if (e.key === 'Enter') { e.preventDefault(); onopen(id); }
  }
</script>

<div class="table-wrap">
  <table role="grid" aria-label={text(strings.grid.caption)} aria-describedby="grid-keys" class="concept-table">
    <thead>
      <tr>
        <th scope="col">{text(strings.grid.concept)}</th>
        <th scope="col">{text(strings.grid.domain)}</th>
        <th scope="col">{text(strings.grid.stage)}</th>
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
          onclick={() => onselect(r.id)}
          ondblclick={() => onopen(r.id)}
          onkeydown={(e) => key(e, r.id)}
        >
          <td data-testid="concept-title">{r.title}</td>
          <td>{r.domain}</td>
          <td>{r.stage}</td>
          <td data-testid="health" data-health={r.health}><span class={`mark health-${r.health}`} aria-hidden="true">{HEALTH_MARK[r.health]}</span> {text(strings.health[r.health])}</td>
          <td data-testid="mastery">{r.M.toFixed(2)}</td>
          <td data-testid="due">{r.due}</td>
          <td data-testid="prereqs">
            {#if r.prereqs.length === 0}
              {text(strings.grid.none)}
            {:else}
              <ul>
                {#each r.prereqs as p (p.id)}
                  <li data-testid="prereq-link" data-health={p.health}>{p.title}: <span class={`mark health-${p.health}`} aria-hidden="true">{HEALTH_MARK[p.health]}</span> {text(strings.health[p.health])}</li>
                {/each}
              </ul>
            {/if}
          </td>
        </tr>
      {/each}
    </tbody>
  </table>
</div>
