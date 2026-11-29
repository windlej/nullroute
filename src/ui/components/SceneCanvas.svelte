<script lang="ts">
  import { onMount } from 'svelte';
  import { loadGraph } from '../../content/loader.ts';
  import { map } from '../state/map.svelte.ts';
  import { outages } from '../state/outages.svelte.ts';
  import { reducedMotion } from '../state/motion.svelte.ts';
  import { zoom, visibleIds } from '../state/selection.svelte.ts';
  import type { SceneHandle } from '../../scene/index.ts';

  let canvas: HTMLCanvasElement | undefined = $state();
  let host: HTMLDivElement | undefined = $state();
  let handle = $state.raw<SceneHandle | null>(null);

  // The single reduced-motion source goes to the scene as a parameter (A11Y-02).
  $effect(() => {
    if (!handle || !canvas) return;
    handle.setMotion(!reducedMotion());
    canvas.dataset.motion = String(!reducedMotion());
  });

  // Zoom level and selection (MAP-03). The 2D table shows the same node set.
  $effect(() => {
    if (!handle || !canvas) return;
    const ids = handle.setView(zoom(), map.selectedId);
    void visibleIds;
    canvas.dataset.visible = ids.join(',');
    canvas.dataset.selected = map.selectedId ?? '';
    canvas.dataset.frames = String(handle.frames());
    canvas.dataset.positions = JSON.stringify(handle.screenPositions());
  });

  // Health, due rings, and outage sparks follow the map state (MAP-01, MAP-04a).
  $effect(() => {
    if (!handle || !canvas) return;
    const nodes = Object.fromEntries(map.rows.map((r) => [r.id, r.health]));
    const due = Object.fromEntries(map.rows.map((r) => [r.id, r.due]));
    const links = map.rows.flatMap((r) => r.prereqs.map((p) => ({ from: p.id, to: r.id, health: p.health })));
    canvas.dataset.links = handle.setHealth({ nodes, links, due, outages: outages.active.filter((o) => o.kind === 'link').map((o) => o.target) });
  });

  onMount(() => {
    let dispose: (() => void) | undefined;
    let ro: ResizeObserver | undefined;
    void (async () => {
      try {
        // three.js and the scene code are a separate chunk, requested only once this mounts (MAP-05).
        const [{ mountScene }, graph] = await Promise.all([import('../../scene/index.ts'), loadGraph()]);
        if (!canvas || !host) return;
        const h = mountScene(canvas, graph);
        handle = h;
        h.onPick((id) => { map.selectedId = id; });
        const fit = () => h.resize(host!.clientWidth, Math.max(240, Math.round(host!.clientWidth * 0.5)));
        ro = new ResizeObserver(fit);
        ro.observe(host);
        fit();
        dispose = () => h.dispose();
        canvas.dataset.ready = 'true';
      } catch {
        // WebGL unavailable: the 2D list is the accessible equivalent and stays complete.
      }
    })();
    return () => { ro?.disconnect(); dispose?.(); };
  });
</script>

<div bind:this={host} class="scene-host">
  <canvas bind:this={canvas} aria-hidden="true" data-testid="scene-canvas"></canvas>
</div>
