<script lang="ts">
  import WindowFrame from '../components/WindowFrame.svelte';
  import { onMount } from 'svelte';
  import RecallCard from '../components/cards/RecallCard.svelte';
  import PredictCard from '../components/cards/PredictCard.svelte';
  import TroubleshootCard from '../components/cards/TroubleshootCard.svelte';
  import ConfidencePicker from '../components/cards/ConfidencePicker.svelte';
  import { review, startReview, reveal, revealStep, nextStep, rate, setConfidence, answerComplete } from '../state/review.svelte.ts';
  import { preferences } from '../state/preferences.svelte.ts';
  import { strings } from '../strings.ts';
  import { trackFree } from '../state/layout.svelte.ts';

  import type { Rating } from '../../core/srs/fsrs.ts';

  const text = (v: { themed: string; plain: string }) => (preferences.plainLabels ? v.plain : v.themed);
  const ratings: { id: Rating; label: { themed: string; plain: string } }[] = [
    { id: 'again', label: strings.review.again },
    { id: 'hard', label: strings.review.hard },
    { id: 'good', label: strings.review.good },
    { id: 'easy', label: strings.review.easy },
  ];
  const typeLabel = $derived(
    review.current?.type === 'recall' ? strings.review.typeRecall
      : review.current?.type === 'predict-output' ? strings.review.typePredict
        : strings.review.typeTroubleshoot,
  );
  const started = $derived(review.current !== null && !(review.current.type === 'troubleshoot' ? review.stepRevealed || review.stepIndex > 0 : review.revealed));

  onMount(() => { void startReview(); });
</script>

<section class="review-view">
<div class="col-left">
<WindowFrame title={text(strings.review.title)} level={2} class="review-window" testid="review-window">
  {#if review.status === 'loading'}
    <p>{text(strings.review.loading)}</p>
  {:else if review.status === 'error'}
    <div class="panel" role="alert">
      <p>{text(strings.review.loadError.what)}</p>
      <p>{text(strings.review.loadError.where)}</p>
      <p>{text(strings.review.loadError.fix)}</p>
    </div>
  {:else if review.status === 'empty'}
    <p>{text(strings.review.empty.text)}</p>
    <a class="button" href="#/">{text(strings.review.empty.action)}</a>
  {:else if review.current}
    <p class="meta">
      {text(strings.review.progress)} {review.index + 1} {text(strings.review.of)} {review.order.length}
      {#if review.isNew}<span class="tag">{text(strings.review.newTag)}</span>{/if}
    </p>
    <div class="card-view">
      <p class="card-type" data-testid="card-type">{text(typeLabel)}</p>
      {#if review.current.type === 'recall'}
        <RecallCard card={review.current} revealed={review.revealed} onreveal={reveal} />
      {:else if review.current.type === 'predict-output'}
        <PredictCard card={review.current} revealed={review.revealed} onreveal={reveal} />
      {:else}
        <TroubleshootCard card={review.current} stepIndex={review.stepIndex} stepRevealed={review.stepRevealed} onrevealstep={revealStep} onnextstep={nextStep} />
      {/if}
      {#if started}
        <ConfidencePicker value={review.confidence} onchange={setConfidence} />
      {/if}
      {#if answerComplete()}
        <div role="group" aria-label={text(strings.review.rate)} class="ratings">
          {#each ratings as r (r.id)}
            <button type="button" disabled={review.busy} onclick={() => rate(r.id)}>{text(r.label)}</button>
          {/each}
        </div>
      {/if}
    </div>
  {/if}
</WindowFrame>
</div>
<!-- The scene shows here; a stored review sends packets to dependents (MAP-09). -->
<div class="free-area" aria-hidden="true" {@attach trackFree}></div>
</section>
