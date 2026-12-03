<script lang="ts">
  import { readouts } from '../state/status.svelte.ts';
  import { preferences } from '../state/preferences.svelte.ts';
  import { strings } from '../strings.ts';
  import FlipNumber from './FlipNumber.svelte';
  import { mapEvents, tickerText } from '../state/map-events.svelte.ts';

  const text = (v: { themed: string; plain: string }) => (preferences.plainLabels ? v.plain : v.themed);
  const labels = {
    due: [strings.status.due, strings.status.dueUnit],
    outages: [strings.status.outages, strings.status.outagesUnit],
    blast: [strings.status.blast, strings.status.blastUnit],
    streak: [strings.status.streak, strings.status.streakUnit],
    testimony: [strings.status.testimony, strings.status.testimonyUnit],
  } as const;
  const rs = $derived(readouts());
  /** The last map events after the live values (STY-06a). */
  const ev = $derived(mapEvents.log.map(tickerText));
  const SEP = ' · ';
  const SP = ' ';
</script>

<!-- A pause target: it stops on hover and on focus (VOX-08). The strip above carries the same values for assistive technology. -->
<!-- The band takes focus so that focus pauses it (VOX-08). -->
<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div class="ticker" data-testid="ticker" tabindex="0" role="group" aria-label={text(strings.status.group)}>
  <span class="ticker-track" data-testid="ticker-track">{#each [0, 1, 2] as k (k)}{#each rs as r, i (r.id)}{text(labels[r.id][0])}{SP}<FlipNumber value={r.value} />{SP}{text(labels[r.id][1])}{i < rs.length - 1 || ev.length > 0 || k < 2 ? SEP : ''}{/each}{#each ev as e, j (j)}<span data-testid="ticker-event">{e}</span>{j < ev.length - 1 || k < 2 ? SEP : ''}{/each}{/each}</span>
</div>
