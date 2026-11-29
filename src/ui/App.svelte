<script lang="ts">
  import '../styles/fonts.css';
  import '../styles/tokens.css';
  import '../styles/intensity.css';
  import '../styles/review.css';
  import '../styles/settings.css';
  import '../styles/concept.css';
  import '../styles/grid.css';
  import './state/motion.svelte.ts';
  import IntensityDial from './components/IntensityDial.svelte';
  import PlainLabelsToggle from './components/PlainLabelsToggle.svelte';
  import Review from './views/Review.svelte';
  import Settings from './views/Settings.svelte';
  import Concept from './views/Concept.svelte';
  import TeachBack from './views/TeachBack.svelte';
  import Grid from './views/Grid.svelte';
  import OutagesPanel from './views/OutagesPanel.svelte';
  import Dashboard from './views/Dashboard.svelte';
  import { onMount } from 'svelte';
  import { loadSettings } from './state/settings.svelte.ts';
  import { preferences } from './state/preferences.svelte.ts';
  import { strings } from './strings.ts';

  // Interim hash route until the router in T54a.
  let hash = $state(typeof location === 'undefined' ? '' : location.hash);
  onMount(() => { void loadSettings(); });
  const text = (v: { themed: string; plain: string }) => (preferences.plainLabels ? v.plain : v.themed);
</script>

<svelte:window onhashchange={() => (hash = location.hash)} />

<main>
  <h1 class="display">{text(strings.app.name)}</h1>
  <nav>
    <a href="#/">{text(strings.nav.home)}</a>
    <a href="#/grid">{text(strings.nav.grid)}</a>
    <a href="#/dashboard">{text(strings.nav.dashboard)}</a>
    <a href="#/outages">{text(strings.nav.outages)}</a>
    <a href="#/review">{text(strings.nav.review)}</a>
    <a href="#/settings">{text(strings.nav.settings)}</a>
  </nav>
  {#if hash === '#/grid'}
    <Grid />
  {:else if hash === '#/dashboard'}
    <Dashboard />
  {:else if hash === '#/outages'}
    <OutagesPanel />
  {:else if hash === '#/review' || hash.startsWith('#/review/')}
    <Review />
  {:else if hash.startsWith('#/concept/')}
    <Concept id={decodeURIComponent(hash.slice('#/concept/'.length))} />
  {:else if hash.startsWith('#/teachback/')}
    <TeachBack id={decodeURIComponent(hash.slice('#/teachback/'.length))} />
  {:else if hash === '#/settings'}
    <Settings />
  {:else}
    <div class="panel">
      <IntensityDial />
      <PlainLabelsToggle />
    </div>
  {/if}
</main>
