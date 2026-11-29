<script lang="ts">
  import WindowFrame from '../components/WindowFrame.svelte';
  import { supported, openSupported } from '../state/supported.svelte.ts';
  import { preferences } from '../state/preferences.svelte.ts';
  import { strings } from '../strings.ts';

  const text = (v: { themed: string; plain: string }) => (preferences.plainLabels ? v.plain : v.themed);
  $effect(() => { void openSupported(); });
</script>

<section class="sheet">
  {#if supported.status === 'loading'}
    <p class="wide">{text(strings.supported.loading)}</p>
  {:else if supported.status === 'error' || !supported.data}
    <div class="panel wide" role="alert">
      <p>{text(strings.supported.loadError.what)}</p>
      <p>{text(strings.supported.loadError.where)}</p>
      <p>{text(strings.supported.loadError.fix)}</p>
    </div>
  {:else}
    {@const d = supported.data}
    <WindowFrame title={text(strings.supported.title)} level={2} class="supported-block">
      <p data-testid="supported-status">{text(strings.supported.status)}: {d.status}</p>
      <p>{text(strings.supported.note)}</p>
      <h3>{text(strings.supported.versions)}</h3>
      <ul data-testid="supported-versions">
        <li>iproute2: {d.versions.iproute2}</li>
        <li>iputils: {d.versions.iputils}</li>
        <li>frr: {d.versions.frr}</li>
      </ul>
    </WindowFrame>
    <WindowFrame title={text(strings.supported.linux)} class="supported-block" testid="supported-linux">
      <ul>
        {#each d.linux as c (c.usage)}
          <li><code>{c.usage}</code>: {c.description}</li>
        {/each}
      </ul>
    </WindowFrame>
    <WindowFrame title={text(strings.supported.frr)} class="supported-block" testid="supported-frr">
      {#each d.frr as m (m.mode)}
        <h4>{m.mode}</h4>
        <ul>
          {#each m.commands as c (c)}
            <li><code>{c}</code></li>
          {/each}
        </ul>
      {/each}
    </WindowFrame>
  {/if}
</section>
