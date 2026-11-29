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
  const line = $derived(readouts().map((r) => `${text(labels[r.id][0])} ${r.value} ${text(labels[r.id][1])}`).join(' · '));
</script>

<!-- A pause target: it stops on hover and on focus (VOX-08). The strip above carries the same values for assistive technology. -->
<!-- The band takes focus so that focus pauses it (VOX-08). -->
<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div class="ticker" data-testid="ticker" tabindex="0" role="group" aria-label={text(strings.status.group)}>
  <span class="ticker-track" data-testid="ticker-track">{line} · {line} · {line}</span>
</div>
