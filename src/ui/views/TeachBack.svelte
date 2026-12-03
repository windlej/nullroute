<script lang="ts">
  import WindowFrame from '../components/WindowFrame.svelte';
  import { conceptPage, openConcept } from '../state/concept.svelte.ts';
  import { getDb } from '../state/settings.svelte.ts';
  import { teachbacksRepo } from '../../data/repositories/teachbacks.ts';
  import { teachbackScore } from '../../core/scoring/teachback.ts';
  import { emitMapEvent } from '../state/map-events.svelte.ts';
  import { preferences } from '../state/preferences.svelte.ts';
  import { strings } from '../strings.ts';

  let { id }: { id: string } = $props();
  const text = (v: { themed: string; plain: string }) => (preferences.plainLabels ? v.plain : v.themed);

  let explanation = $state('');
  let rubricShown = $state(false);
  let keyTicks = $state<boolean[]>([]);
  let missTicks = $state<boolean[]>([]);
  let saved = $state<number | null>(null);
  const hits = $derived(keyTicks.filter(Boolean).length);
  const misses = $derived(missTicks.filter(Boolean).length);

  $effect(() => {
    void openConcept(id).then(() => {
      keyTicks = (conceptPage.concept?.rubric?.key_points ?? []).map(() => false);
      missTicks = (conceptPage.concept?.rubric?.misconceptions ?? []).map(() => false);
    });
  });

  async function save(): Promise<void> {
    const r = conceptPage.concept?.rubric;
    if (!r) return;
    const keyPointHits = keyTicks.flatMap((t, i) => (t ? [i] : []));
    const misconceptionHits = missTicks.flatMap((t, i) => (t ? [i] : []));
    const score = teachbackScore({ keyPoints: r.key_points.length, keyPointHits: keyPointHits.length, misconceptionHits: misconceptionHits.length });
    await teachbacksRepo(getDb()).add({ conceptId: id, timestamp: Date.now(), text: explanation, keyPointHits, misconceptionHits, score });
    emitMapEvent('teachback', [id]);
    saved = score;
  }
</script>

<section class="sheet">
  <WindowFrame title={`${text(strings.teachback.title)}${conceptPage.concept ? `: ${conceptPage.concept.title}` : ''}`} level={2} class="concept-block wide">
  {#if conceptPage.status === 'ready' && conceptPage.concept}
    {@const rubric = conceptPage.concept.rubric}
    {#if !rubric || rubric.key_points.length === 0}
      <p>{text(strings.teachback.noRubric.text)}</p>
      <a class="button" href={`#/concept/${id}`}>{text(strings.teachback.noRubric.action)}</a>
    {:else}
      <div>
        <p>{text(strings.teachback.prompt)}</p>
        <label class="field">
          <span>{text(strings.teachback.explanation)}</span>
          <textarea rows="8" bind:value={explanation} disabled={saved !== null}></textarea>
        </label>
        {#if !rubricShown}
          <button type="button" disabled={explanation.trim() === ''} onclick={() => (rubricShown = true)}>{text(strings.teachback.showRubric)}</button>
        {:else}
          <div data-testid="rubric">
            <fieldset>
              <legend>{text(strings.teachback.keyPoints)}</legend>
              {#each rubric.key_points as kp, i (i)}
                <label class="field"><input type="checkbox" bind:checked={keyTicks[i]} disabled={saved !== null} /> {kp}</label>
              {/each}
            </fieldset>
            {#if rubric.misconceptions.length}
              <fieldset>
                <legend>{text(strings.teachback.misconceptions)}</legend>
                {#each rubric.misconceptions as m, i (i)}
                  <label class="field"><input type="checkbox" bind:checked={missTicks[i]} disabled={saved !== null} /> {m}</label>
                {/each}
              </fieldset>
            {/if}
            {#if saved === null}
              <button type="button" onclick={save}>{text(strings.teachback.save)}</button>
            {:else}
              <!-- SCR-10a: hits over total, misconceptions ticked, score to 2 decimals. -->
              <dl class="teachback-result" role="status" data-testid="teachback-result">
                <dt>{text(strings.teachback.keyPointsHit)}</dt><dd data-testid="teachback-hits">{hits} / {rubric.key_points.length}</dd>
                <dt>{text(strings.teachback.misconceptionCount)}</dt><dd data-testid="teachback-misses">{misses}</dd>
                <dt>{text(strings.teachback.score)}</dt><dd><output data-testid="teachback-score">{saved.toFixed(2)}</output></dd>
              </dl>
              <a class="button" href="#/grid">{text(strings.teachback.gridLink)}</a>
            {/if}
          </div>
        {/if}
      </div>
    {/if}
  {:else if conceptPage.status !== 'loading'}
    <div class="panel" role="alert">
      <p>{text(strings.concept.notFound.what)} <code>{id}</code></p>
      <p>{text(strings.concept.notFound.where)}</p>
      <p>{text(strings.concept.notFound.fix)}</p>
    </div>
  {/if}
  </WindowFrame>
</section>
