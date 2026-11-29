<script lang="ts">
  import '../styles/fonts.css';
  import '../styles/tokens.css';
  import '../styles/intensity.css';
  import '../styles/review.css';
  import '../styles/settings.css';
  import '../styles/concept.css';
  import '../styles/grid.css';
  import '../styles/ticker.css';
  import '../styles/emphasis.css';
  import '../styles/lab.css';
  import '../styles/supported.css';
  import '../styles/labs.css';
  import './state/motion.svelte.ts';
  import { onMount } from 'svelte';
  import IntensityDial from './components/IntensityDial.svelte';
  import PlainLabelsToggle from './components/PlainLabelsToggle.svelte';
  import Review from './views/Review.svelte';
  import Settings from './views/Settings.svelte';
  import Concept from './views/Concept.svelte';
  import TeachBack from './views/TeachBack.svelte';
  import Grid from './views/Grid.svelte';
  import Lab from './views/Lab.svelte';
  import Labs from './views/Labs.svelte';
  import Supported from './views/Supported.svelte';
  import OutagesPanel from './views/OutagesPanel.svelte';
  import StatusStrip from './components/StatusStrip.svelte';
  import TickerBand from './components/TickerBand.svelte';
  import { refreshStatus } from './state/status.svelte.ts';
  import Dashboard from './views/Dashboard.svelte';
  import { loadSettings } from './state/settings.svelte.ts';
  import { resolveStart, rememberView } from './state/last-view.svelte.ts';
  import { parseRoute } from './router.ts';
  import { preferences } from './state/preferences.svelte.ts';
  import { strings } from './strings.ts';

  let hash = $state(typeof location === 'undefined' ? '' : location.hash);
  let ready = $state(false);
  const route = $derived(parseRoute(hash));
  const text = (v: { themed: string; plain: string }) => (preferences.plainLabels ? v.plain : v.themed);

  onMount(() => {
    void (async () => {
      await loadSettings();
      const start = await resolveStart(location.hash);
      if (start !== location.hash) location.replace(start);
      hash = location.hash;
      ready = true;
    })();
  });

  $effect(() => { if (ready) rememberView(hash); });
  $effect(() => { if (ready) { void hash; void refreshStatus(); } });
</script>

<svelte:window onhashchange={() => (hash = location.hash)} />

<main>
  <header class="chrome">
    <h1 class="display">{text(strings.app.name)}</h1>
    <nav>
      <a href="#/grid">{text(strings.nav.grid)}</a>
      <a href="#/dashboard">{text(strings.nav.dashboard)}</a>
      <a href="#/labs">{text(strings.nav.labs)}</a>
      <a href="#/outages">{text(strings.nav.outages)}</a>
      <a href="#/review">{text(strings.nav.review)}</a>
      <a href="#/settings">{text(strings.nav.settings)}</a>
    </nav>
    <div class="appearance">
      <IntensityDial />
      <PlainLabelsToggle />
    </div>
  </header>
  {#if ready}
    <StatusStrip />
    <TickerBand />
    {#if route.view === 'grid'}
      <Grid />
    {:else if route.view === 'review'}
      <Review />
    {:else if route.view === 'dashboard'}
      <Dashboard />
    {:else if route.view === 'outages'}
      <OutagesPanel />
    {:else if route.view === 'settings'}
      <Settings />
    {:else if route.view === 'concept'}
      <Concept id={route.id} />
    {:else if route.view === 'teachback'}
      <TeachBack id={route.id} />
    {:else if route.view === 'lab'}
      <Lab id={route.id} />
    {:else if route.view === 'supported'}
      <Supported />
    {:else if route.view === 'labs'}
      <Labs />
    {/if}
  {/if}
</main>
