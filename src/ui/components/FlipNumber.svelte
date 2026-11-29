<script lang="ts">
  // Stepped digit flip (STY-09): on change, 3 steps at 4 steps per second, at Static only and never under reduced
  // motion. Step 1 folds the old value, step 2 unfolds the new one, step 3 shows the seam; then it settles.
  import { preferences } from '../state/preferences.svelte.ts';
  import { reducedMotion } from '../state/motion.svelte.ts';
  import { untrack } from 'svelte';

  let { value }: { value: number } = $props();
  const STEP_MS = 250;
  // svelte-ignore state_referenced_locally
  let shown = $state(value);
  let frame = $state(0);
  let timer: ReturnType<typeof setTimeout> | null = null;

  $effect(() => {
    const next = value;
    const animate = preferences.intensity === 2 && !reducedMotion();
    // Only the value and the motion settings drive this effect; the frames it writes do not.
    if (untrack(() => next === shown)) {
      if (timer) { clearTimeout(timer); timer = null; frame = 0; }
      return;
    }
    if (timer) { clearTimeout(timer); timer = null; }
    if (!animate) { shown = next; frame = 0; return; }
    frame = 1;
    timer = setTimeout(() => {
      shown = next;
      frame = 2;
      timer = setTimeout(() => {
        frame = 3;
        timer = setTimeout(() => { frame = 0; timer = null; }, STEP_MS);
      }, STEP_MS);
    }, STEP_MS);
  });
</script>

<b class="flip" data-flip={frame}>{shown}</b>
