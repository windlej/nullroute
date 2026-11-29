<script lang="ts">
  import WindowFrame from '../components/WindowFrame.svelte';
  import { loadBundle } from '../../content/loader.ts';
  import type { Bundle } from '../../core/schema/index.ts';
  import { preferences } from '../state/preferences.svelte.ts';
  import { strings } from '../strings.ts';

  const text = (v: { themed: string; plain: string }) => (preferences.plainLabels ? v.plain : v.themed);
  let status = $state<'loading' | 'ready' | 'error'>('loading');
  let labs = $state<Bundle['labs']>([]);

  $effect(() => {
    void loadBundle()
      .then((b) => { labs = [...b.labs].sort((a, c) => a.stage - c.stage || a.title.localeCompare(c.title)); status = 'ready'; })
      .catch(() => { status = 'error'; });
  });
</script>

<section class="sheet">
  {#if status === 'loading'}
    <p class="wide">{text(strings.labs.loading)}</p>
  {:else if status === 'error'}
    <div class="panel wide" role="alert">
      <p>{text(strings.labs.loadError.what)}</p>
      <p>{text(strings.labs.loadError.where)}</p>
      <p>{text(strings.labs.loadError.fix)}</p>
    </div>
  {:else if labs.length === 0}
    <WindowFrame title={text(strings.labs.title)} level={2}>
      <p>{text(strings.labs.empty.text)}</p>
      <p><a href="#/grid">{text(strings.labs.empty.action)}</a></p>
    </WindowFrame>
  {:else}
    <WindowFrame title={text(strings.labs.title)} level={2} class="labs-table-wrap wide">
      <table class="labs-table" data-testid="labs-table">
        <thead>
          <tr>
            <th scope="col">{text(strings.labs.name)}</th>
            <th scope="col">{text(strings.labs.stage)}</th>
            <th scope="col">{text(strings.labs.difficulty)}</th>
            <th scope="col">{text(strings.labs.minutes)}</th>
          </tr>
        </thead>
        <tbody>
          {#each labs as l (l.id)}
            <tr data-testid={`lab-row-${l.id}`}>
              <th scope="row"><a href={`#/lab/${l.id}`}>{l.title}</a></th>
              <td data-testid={`lab-stage-${l.id}`}>{l.stage}</td>
              <td data-testid={`lab-difficulty-${l.id}`}>{l.difficulty}</td>
              <td data-testid={`lab-minutes-${l.id}`}>{l.est_minutes}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </WindowFrame>
  {/if}
</section>
