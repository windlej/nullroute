<script lang="ts">
  // Full-bleed stage for the scene (MAP-11). Fixed behind the windows; hidden, not unmounted, on other views.
  import SceneCanvas from './SceneCanvas.svelte';
  let { shown }: { shown: boolean } = $props();
</script>

<div class="stage" hidden={!shown} data-testid="scene-stage">
  <SceneCanvas />
</div>
