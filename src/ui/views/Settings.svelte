<script lang="ts">
  import { onMount } from 'svelte';
  import ExportImport from './ExportImport.svelte';
  import IntensityDial from '../components/IntensityDial.svelte';
  import PlainLabelsToggle from '../components/PlainLabelsToggle.svelte';
  import { settings, loadSettings, saveSetting } from '../state/settings.svelte.ts';
  import { preferences } from '../state/preferences.svelte.ts';
  import { mastery } from '../../core/scoring/mastery.ts';
  import { strings } from '../strings.ts';

  const text = (v: { themed: string; plain: string }) => (preferences.plainLabels ? v.plain : v.themed);
  // The scoring.md example vector, recomputed from the current weights.
  const example = $derived(mastery({ R: 0.9, L: 1.0, T: 0.5 }, settings.weights).toFixed(3));

  const platforms = [
    { id: 'linux', label: strings.settings.platformLinux },
    { id: 'frr', label: strings.settings.platformFrr },
  ];
  function togglePlatform(id: string, on: boolean): void {
    const next = settings.enabledPlatforms.filter((p) => p !== id);
    if (on) next.push(id);
    settings.enabledPlatforms = platforms.map((p) => p.id).filter((p) => next.includes(p));
    void saveSetting('enabledPlatforms', [...settings.enabledPlatforms]);
  }

  onMount(() => { void loadSettings(); });
</script>

<section>
  <h2 class="display">{text(strings.settings.title)}</h2>

  <div class="panel settings-block">
    <label class="field">
      <span>{text(strings.settings.reviewCap)}</span>
      <input type="number" min="0" max="9999" bind:value={settings.reviewCap} onchange={() => saveSetting('reviewCap', settings.reviewCap)} />
    </label>
    <label class="field">
      <span>{text(strings.settings.newCap)}</span>
      <input type="number" min="0" max="9999" bind:value={settings.newCap} onchange={() => saveSetting('newCap', settings.newCap)} />
    </label>
    <label class="field">
      <span>{text(strings.settings.rollover)}</span>
      <input type="number" min="0" max="23" bind:value={settings.rolloverHour} onchange={() => saveSetting('rolloverHour', settings.rolloverHour)} />
    </label>
  </div>

  <div class="panel settings-block">
    <h3>{text(strings.settings.weightsHeading)}</h3>
    <label class="field">
      <span>{text(strings.settings.weightR)}</span>
      <input type="number" min="0" max="1" step="0.05" bind:value={settings.weights.r} onchange={() => saveSetting('weights', { ...settings.weights })} />
    </label>
    <label class="field">
      <span>{text(strings.settings.weightL)}</span>
      <input type="number" min="0" max="1" step="0.05" bind:value={settings.weights.l} onchange={() => saveSetting('weights', { ...settings.weights })} />
    </label>
    <label class="field">
      <span>{text(strings.settings.weightT)}</span>
      <input type="number" min="0" max="1" step="0.05" bind:value={settings.weights.t} onchange={() => saveSetting('weights', { ...settings.weights })} />
    </label>
    <p>{text(strings.settings.example)}: <output data-testid="mastery-example">{example}</output></p>
  </div>

  <div class="panel settings-block">
    <h3>{text(strings.settings.platformsHeading)}</h3>
    {#each platforms as p (p.id)}
      <label class="field">
        <input type="checkbox" checked={settings.enabledPlatforms.includes(p.id)} onchange={(e) => togglePlatform(p.id, e.currentTarget.checked)} />
        {text(p.label)}
      </label>
    {/each}
  </div>

  <div class="panel settings-block">
    <h3>{text(strings.settings.appearance)}</h3>
    <IntensityDial />
    <PlainLabelsToggle />
  </div>

  <ExportImport />
</section>
