<script lang="ts">
  import { onMount } from 'svelte';
  import { lab } from '../../state/lab.svelte.ts';
  import type { LabSceneHandle } from '../../../scene/lab-topology.ts';

  let canvas: HTMLCanvasElement | undefined = $state();
  let host: HTMLDivElement | undefined = $state();
  let handle = $state.raw<LabSceneHandle | null>(null);

  $effect(() => {
    if (!handle || !canvas) return;
    handle.setHop(lab.hop);
    canvas.dataset.playing = String(lab.playing);
  });
  $effect(() => { handle?.setDrop(lab.dropAt); });

  onMount(() => {
    let dispose: (() => void) | undefined;
    let ro: ResizeObserver | undefined;
    void (async () => {
      try {
        // Same lazy chunk as the map scene: three.js loads only when this mounts (MAP-05).
        const { mountLabTopology } = await import('../../../scene/lab-topology.ts');
        if (!canvas || !host) return;
        const h = mountLabTopology(canvas, lab.layout);
        handle = h;
        const fit = () => h.resize(host!.clientWidth, Math.max(200, Math.round(host!.clientWidth * 0.4)));
        ro = new ResizeObserver(fit);
        ro.observe(host);
        fit();
        dispose = () => h.dispose();
        canvas.dataset.ready = 'true';
      } catch {
        // WebGL unavailable: the 2D topology and the trace list carry the same hops.
      }
    })();
    return () => { ro?.disconnect(); dispose?.(); };
  });
</script>

<div bind:this={host} class="scene-host">
  <canvas bind:this={canvas} aria-hidden="true" data-testid="lab-scene" data-playing="false" data-hop-steps="0"></canvas>
</div>
