<script lang="ts">
  import WindowFrame from '../WindowFrame.svelte';
  import { lab, revealHint } from '../../state/lab.svelte.ts';
  import { preferences } from '../../state/preferences.svelte.ts';
  import { strings } from '../../strings.ts';

  const text = (v: { themed: string; plain: string }) => (preferences.plainLabels ? v.plain : v.themed);
  const hints = $derived([...(lab.def?.hints ?? [])].sort((a, b) => a.level - b.level));
</script>

<WindowFrame title={text(strings.lab.hints)} class="lab-block" testid="hint-ladder">
  <p><small>{text(strings.lab.hintCost)}</small></p>
  <ol>
    {#each hints.slice(0, lab.hintsRevealed) as h (h.level)}
      <li data-testid="hint-text"><span class="tag">{text(strings.lab.hintLevel)} {h.level}</span> {h.text}</li>
    {/each}
  </ol>
  <button type="button" data-testid="hint-reveal" disabled={lab.hintsRevealed >= hints.length} onclick={revealHint}>
    {text(strings.lab.revealHint)} ({lab.hintsRevealed}/{hints.length})
  </button>
</WindowFrame>
