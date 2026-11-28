<script lang="ts">
  import '../styles/fonts.css';
  import '../styles/tokens.css';
  import '../styles/intensity.css';
  import './state/motion.svelte.ts';
  import IntensityDial from './components/IntensityDial.svelte';
  import PlainLabelsToggle from './components/PlainLabelsToggle.svelte';
  import { preferences } from './state/preferences.svelte.ts';
  import { strings } from './strings.ts';
</script>

<main>
  <h1 class="display">{preferences.plainLabels ? strings.app.name.plain : strings.app.name.themed}</h1>
  <div class="panel">
    <IntensityDial />
    <PlainLabelsToggle />
  </div>
</main>
