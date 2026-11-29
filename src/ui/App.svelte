<script lang="ts">
  import '../styles/fonts.css';
  import '../styles/tokens.css';
  import '../styles/intensity.css';
  import '../styles/review.css';
  import './state/motion.svelte.ts';
  import IntensityDial from './components/IntensityDial.svelte';
  import PlainLabelsToggle from './components/PlainLabelsToggle.svelte';
  import Review from './views/Review.svelte';
  import { preferences } from './state/preferences.svelte.ts';
  import { strings } from './strings.ts';

  // Interim hash route until the router in T54a.
  let hash = $state(typeof location === 'undefined' ? '' : location.hash);
  const text = (v: { themed: string; plain: string }) => (preferences.plainLabels ? v.plain : v.themed);
</script>

<svelte:window onhashchange={() => (hash = location.hash)} />

<main>
  <h1 class="display">{text(strings.app.name)}</h1>
  <nav>
    <a href="#/">{text(strings.nav.home)}</a>
    <a href="#/review">{text(strings.nav.review)}</a>
  </nav>
  {#if hash === '#/review'}
    <Review />
  {:else}
    <div class="panel">
      <IntensityDial />
      <PlainLabelsToggle />
    </div>
  {/if}
</main>
