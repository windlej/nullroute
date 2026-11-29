<script lang="ts">
  import { supported, openSupported } from '../state/supported.svelte.ts';
  import { preferences } from '../state/preferences.svelte.ts';
  import { strings } from '../strings.ts';

  const text = (v: { themed: string; plain: string }) => (preferences.plainLabels ? v.plain : v.themed);
  $effect(() => { void openSupported(); });
</script>

<section>
  <h2 class="display">{text(strings.supported.title)}</h2>
  {#if supported.status === 'loading'}
    <p>{text(strings.supported.loading)}</p>
  {:else if supported.status === 'error' || !supported.data}
    <div class="panel" role="alert">
      <p>{text(strings.supported.loadError.what)}</p>
      <p>{text(strings.supported.loadError.where)}</p>
      <p>{text(strings.supported.loadError.fix)}</p>
    </div>
  {:else}
    {@const d = supported.data}
    <div class="panel supported-block">
      <p data-testid="supported-status">{text(strings.supported.status)}: {d.status}</p>
      <p>{text(strings.supported.note)}</p>
      <h3>{text(strings.supported.versions)}</h3>
      <ul data-testid="supported-versions">
        <li>iproute2: {d.versions.iproute2}</li>
        <li>iputils: {d.versions.iputils}</li>
        <li>frr: {d.versions.frr}</li>
      </ul>
    </div>
    <div class="panel supported-block" data-testid="supported-linux">
      <h3>{text(strings.supported.linux)}</h3>
      <ul>
        {#each d.linux as c (c.usage)}
          <li><code>{c.usage}</code>: {c.description}</li>
        {/each}
      </ul>
    </div>
    <div class="panel supported-block" data-testid="supported-frr">
      <h3>{text(strings.supported.frr)}</h3>
      {#each d.frr as m (m.mode)}
        <h4>{m.mode}</h4>
        <ul>
          {#each m.commands as c (c)}
            <li><code>{c}</code></li>
          {/each}
        </ul>
      {/each}
    </div>
  {/if}
</section>
