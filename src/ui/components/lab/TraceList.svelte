<script lang="ts">
  import WindowFrame from '../WindowFrame.svelte';
  import { lab } from '../../state/lab.svelte.ts';
  import { preferences } from '../../state/preferences.svelte.ts';
  import { strings } from '../../strings.ts';

  const text = (v: { themed: string; plain: string }) => (preferences.plainLabels ? v.plain : v.themed);
</script>

<WindowFrame title={text(strings.lab.trace)} titleId="trace-heading" landmark={false} class="lab-block">
  <p><small>{text(strings.lab.traceNote)}</small></p>
  <!-- A scrollable list must be focusable for keyboard scrolling (A11Y-01). -->
  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div class="trace-list" tabindex="0" role="region" aria-labelledby="trace-heading" data-testid="trace-list">
    {#if lab.trace.length === 0}
      <p>{text(strings.lab.traceEmpty.text)} {text(strings.lab.traceEmpty.action)}</p>
    {:else}
      {#each lab.trace as g, gi (gi)}
        <p class="trace-command"><code>{g.node}: {g.command}</code></p>
        <ol>
          {#each g.rows as r, ri (ri)}
            <li data-testid="trace-row">
              {#if r.kind === 'hop'}
                <span class="tag">{r.proto.toUpperCase()}</span> {r.from} -&gt; {r.to}
              {:else}
                <span class="tag">{text(strings.lab.traceDrop)}</span> {r.at}: {text(strings.lab.drop[r.reason])}
              {/if}
            </li>
          {/each}
        </ol>
      {/each}
    {/if}
  </div>
</WindowFrame>
