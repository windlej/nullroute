<script lang="ts">
  import { strings } from '../../strings.ts';
  import { preferences } from '../../state/preferences.svelte.ts';

  let { value, onchange }: { value: number | null; onchange: (n: number | null) => void } = $props();
  const text = (v: { themed: string; plain: string }) => (preferences.plainLabels ? v.plain : v.themed);
</script>

<div role="group" aria-label={text(strings.review.confidence)} class="confidence">
  <span>{text(strings.review.confidence)}</span>
  {#each [1, 2, 3, 4, 5] as n (n)}
    <button type="button" aria-pressed={value === n} onclick={() => onchange(n)}>{n}</button>
  {/each}
  <button type="button" aria-pressed={value === null} onclick={() => onchange(null)}>{text(strings.review.confidenceClear)}</button>
</div>
