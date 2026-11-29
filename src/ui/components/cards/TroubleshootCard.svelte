<script lang="ts">
  import type { Card } from '../../../core/schema/index.ts';
  import { strings } from '../../strings.ts';
  import SourceLink from './SourceLink.svelte';
  import { preferences } from '../../state/preferences.svelte.ts';

  let { card, stepIndex, stepRevealed, onrevealstep, onnextstep }: {
    card: Card; stepIndex: number; stepRevealed: boolean; onrevealstep: () => void; onnextstep: () => void;
  } = $props();
  const text = (v: { themed: string; plain: string }) => (preferences.plainLabels ? v.plain : v.themed);
  const steps = $derived(card.steps ?? []);
  const last = $derived(stepIndex >= steps.length - 1);
</script>

<ol class="steps">
  {#each steps.slice(0, stepIndex + 1) as step, i (i)}
    <li>
      <p data-testid="step-prompt"><strong>{text(strings.review.step)} {i + 1}.</strong> {step.prompt}</p>
      {#if i < stepIndex || stepRevealed}
        <p data-testid="step-reveal">{step.reveal}</p>
      {/if}
    </li>
  {/each}
</ol>
{#if stepRevealed && last}
  <SourceLink {card} />
{/if}
{#if !stepRevealed}
  <button type="button" onclick={onrevealstep}>{text(strings.review.revealStep)}</button>
{:else if !last}
  <button type="button" onclick={onnextstep}>{text(strings.review.nextStep)}</button>
{/if}
