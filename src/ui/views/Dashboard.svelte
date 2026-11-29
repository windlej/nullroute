<script lang="ts">
  import WindowFrame from '../components/WindowFrame.svelte';
  import { dashboard, loadDashboard } from '../state/dashboard.svelte.ts';
  import { preferences } from '../state/preferences.svelte.ts';
  import { strings } from '../strings.ts';

  const text = (v: { themed: string; plain: string }) => (preferences.plainLabels ? v.plain : v.themed);
  $effect(() => { void loadDashboard(); });
</script>

<section class="sheet" aria-labelledby="dash-title">
  <h2 id="dash-title" class="sr-only">{text(strings.dashboard.title)}</h2>
  {#if dashboard.status === 'error'}
    <div class="panel wide" role="alert">
      <p>{text(strings.dashboard.loadError.what)}</p>
      <p>{text(strings.dashboard.loadError.where)}</p>
      <p>{text(strings.dashboard.loadError.fix)}</p>
    </div>
  {:else if dashboard.status === 'ready'}
    <WindowFrame title={text(strings.dashboard.streak)} class="dash-block">
      <p class="bignum"><output data-testid="streak">{dashboard.streak}</output> <span>{text(strings.dashboard.days)}</span></p>
    </WindowFrame>
    <WindowFrame title={text(strings.dashboard.domains)} class="dash-block">
      <table>
        <thead><tr><th scope="col">{text(strings.grid.domain)}</th><th scope="col">{text(strings.grid.mastery)}</th><th scope="col">{text(strings.dashboard.concepts)}</th></tr></thead>
        <tbody>
          {#each dashboard.domains as d (d.domain)}
            <tr data-testid="domain-row"><td>{d.domain}</td><td data-testid="domain-mastery">{d.mean.toFixed(2)}</td><td>{d.concepts}</td></tr>
          {/each}
        </tbody>
      </table>
    </WindowFrame>
    <WindowFrame title={text(strings.dashboard.weakest)} class="dash-block">
      {#if dashboard.weakest.length === 0}
        <p>{text(strings.dashboard.weakestEmpty.text)}</p>
        <a href="#/review">{text(strings.dashboard.weakestEmpty.action)}</a>
      {:else}
        <ol>
          {#each dashboard.weakest as w (w.id)}
            <li data-testid="weak-row"><a href={`#/concept/${w.id}`}>{w.title}</a>: <span data-testid="weak-mastery">{w.M.toFixed(2)}</span></li>
          {/each}
        </ol>
      {/if}
    </WindowFrame>
  {/if}
</section>
