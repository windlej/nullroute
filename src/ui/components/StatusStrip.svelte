<script lang="ts">
  import { readouts } from '../state/status.svelte.ts';
  import { preferences } from '../state/preferences.svelte.ts';
  import { strings } from '../strings.ts';

  const text = (v: { themed: string; plain: string }) => (preferences.plainLabels ? v.plain : v.themed);
  const labels = {
    due: [strings.status.due, strings.status.dueUnit],
    outages: [strings.status.outages, strings.status.outagesUnit],
    blast: [strings.status.blast, strings.status.blastUnit],
    streak: [strings.status.streak, strings.status.streakUnit],
  } as const;
</script>

<ul class="status-strip" aria-label={text(strings.status.group)} data-testid="status-strip">
  {#each readouts() as r (r.id)}
    <li data-testid="readout" data-id={r.id}>{text(labels[r.id][0])} <b>{r.value}</b> {text(labels[r.id][1])}</li>
  {/each}
</ul>
