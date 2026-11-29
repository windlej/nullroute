<script lang="ts">
  import { lab, runLine } from '../../state/lab.svelte.ts';
  import { preferences } from '../../state/preferences.svelte.ts';
  import { strings } from '../../strings.ts';

  const text = (v: { themed: string; plain: string }) => (preferences.plainLabels ? v.plain : v.themed);
  const term = $derived(lab.terminals.find((t) => t.nodeId === lab.active));
  let line = $state('');
  let log: HTMLElement | undefined = $state();

  $effect(() => {
    void term?.lines.length;
    if (log) log.scrollTop = log.scrollHeight;
  });

  async function submit(e: Event): Promise<void> {
    e.preventDefault();
    if (!term) return;
    const l = line;
    line = '';
    await runLine(term.nodeId, l);
  }
</script>

{#if term}
  <div class="terminal panel">
    <!-- A scrollable log must be focusable for keyboard scrolling (A11Y-01). -->
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <pre class="term-log" role="log" tabindex="0" aria-label={text(strings.lab.terminalOutput)} bind:this={log} data-testid="terminal-output">{#each term.lines as l, i (i)}<span class={`term-${l.kind}`}>{l.text.endsWith('\n') || l.kind === 'in' ? l.text.replace(/\n$/, '') : l.text}
</span>{/each}</pre>
    <form class="term-form" onsubmit={submit}>
      <label for="term-input" class="term-prompt" data-testid="terminal-prompt">{term.prompt}</label>
      <input
        id="term-input" data-testid="terminal-input" class="term-input" type="text" autocomplete="off" autocapitalize="off"
        spellcheck="false" aria-label={`${text(strings.lab.terminalInput)} ${term.hostname}`} bind:value={line}
      />
      <button type="submit">{text(strings.lab.run)}</button>
    </form>
  </div>
{/if}
