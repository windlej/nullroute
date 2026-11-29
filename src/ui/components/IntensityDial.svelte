<script lang="ts">
  import { preferences, type Intensity } from '../state/preferences.svelte.ts';
  import { strings } from '../strings.ts';

  const levels: { level: Intensity; label: { themed: string; plain: string } }[] = [
    { level: 0, label: strings.dial.plain },
    { level: 1, label: strings.dial.print },
    { level: 2, label: strings.dial.static },
  ];
  const text = (v: { themed: string; plain: string }) => (preferences.plainLabels ? v.plain : v.themed);
</script>

<div class="segmented" role="group" aria-label={text(strings.dial.group)}>
  {#each levels as { level, label } (level)}
    <button type="button" aria-pressed={preferences.intensity === level} onclick={() => (preferences.intensity = level)}>
      {text(label)}
    </button>
  {/each}
</div>
