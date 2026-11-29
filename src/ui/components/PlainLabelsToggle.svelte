<script lang="ts">
  import { preferences } from '../state/preferences.svelte.ts';
  import { strings } from '../strings.ts';
</script>

<label class="toggle">
  <input type="checkbox" bind:checked={preferences.plainLabels} />
  {preferences.plainLabels ? strings.plainLabels.plain : strings.plainLabels.themed}
</label>
