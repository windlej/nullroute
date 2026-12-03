<script lang="ts">
  import { readouts } from '../state/status.svelte.ts';
  import { preferences } from '../state/preferences.svelte.ts';
  import { strings } from '../strings.ts';
  import FlipNumber from './FlipNumber.svelte';

  const text = (v: { themed: string; plain: string }) => (preferences.plainLabels ? v.plain : v.themed);
  const labels = {
    due: [strings.status.due, strings.status.dueUnit],
    outages: [strings.status.outages, strings.status.outagesUnit],
    blast: [strings.status.blast, strings.status.blastUnit],
    streak: [strings.status.streak, strings.status.streakUnit],
    testimony: [strings.status.testimony, strings.status.testimonyUnit],
  } as const;
</script>

<ul class="status-strip" aria-label={text(strings.status.group)} data-testid="status-strip">
  {#each readouts() as r (r.id)}
    <li data-testid="readout" data-id={r.id} data-hot={(r.id === 'outages' || r.id === 'blast') && r.value > 0}><span class="k">{text(labels[r.id][0])}</span> <FlipNumber value={r.value} /> <span class="u">{text(labels[r.id][1])}</span></li>
  {/each}
</ul>
