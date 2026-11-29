<script lang="ts">
  import type { Card } from '../../../core/schema/index.ts';
  import { strings } from '../../strings.ts';
  import SourceLink from './SourceLink.svelte';
  import { preferences } from '../../state/preferences.svelte.ts';

  let { card, revealed, onreveal }: { card: Card; revealed: boolean; onreveal: () => void } = $props();
  const text = (v: { themed: string; plain: string }) => (preferences.plainLabels ? v.plain : v.themed);
</script>

<div class="card-body">
  <p class="card-front">{card.front}</p>
  {#if revealed}
    <div class="card-back" data-testid="answer">
      <h3>{text(strings.review.answer)}</h3>
      <p>{card.back}</p>
      {#if card.snippet}<pre><code>{card.snippet.content}</code></pre>{/if}
      <SourceLink {card} />
    </div>
  {:else}
    <button type="button" onclick={onreveal}>{text(strings.review.reveal)}</button>
  {/if}
</div>
