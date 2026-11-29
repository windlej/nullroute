<script lang="ts">
  import WindowFrame from '../WindowFrame.svelte';
  import { answer, lab, objectiveText, questionFor } from '../../state/lab.svelte.ts';
  import { preferences } from '../../state/preferences.svelte.ts';
  import { strings } from '../../strings.ts';

  const text = (v: { themed: string; plain: string }) => (preferences.plainLabels ? v.plain : v.themed);
</script>

<WindowFrame title={text(strings.lab.objectives)} class="lab-block" testid="objectives-panel">
  <ul class="objectives">
    {#each lab.objectives as o (o.id)}
      {@const q = o.kind === 'question' ? questionFor(o.id) : null}
      <li data-testid={`objective-${o.id}`} data-met={o.met}>
        <span class="mark" aria-hidden="true">{o.met ? '[x]' : '[ ]'}</span>
        <span>{objectiveText(o.id)}</span>
        <span class="tag">{o.met ? text(strings.lab.met) : text(strings.lab.notMet)}</span>
        {#if q}
          <div role="group" aria-label={q.prompt}>
            {#each q.choices as choice, n (n)}
              <button type="button" data-testid={`question-choice-${n}`} aria-pressed={lab.answers[o.id] === n} onclick={() => answer(o.id, n)}>{choice}</button>
            {/each}
          </div>
        {/if}
      </li>
    {/each}
  </ul>
</WindowFrame>
