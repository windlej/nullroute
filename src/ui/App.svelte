<script lang="ts">
  import '../styles/fonts.css';
  import '../styles/tokens.css';
  import '../styles/controls.css';
  import '../styles/window.css';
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
  import '../styles/layout.css';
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
  import SceneStage from './components/SceneStage.svelte';
  import { layout, sceneWanted } from './state/layout.svelte.ts';
  import { map } from './state/map.svelte.ts';
  import { untrack } from 'svelte';
  import { mapEvents, playMapEvents, clearMarks, logText } from './state/map-events.svelte.ts';

  let hash = $state(typeof location === 'undefined' ? '' : location.hash);
  let ready = $state(false);
  const route = $derived(parseRoute(hash));
  const text = (v: { themed: string; plain: string }) => (preferences.plainLabels ? v.plain : v.themed);
  const navItems = [
    { view: 'grid', href: '#/grid', label: strings.nav.grid },
    { view: 'review', href: '#/review', label: strings.nav.review },
    { view: 'outages', href: '#/outages', label: strings.nav.outages },
    { view: 'labs', href: '#/labs', label: strings.nav.labs },
    { view: 'dashboard', href: '#/dashboard', label: strings.nav.dashboard },
    { view: 'settings', href: '#/settings', label: strings.nav.settings },
  ] as const;

  onMount(() => {
    void (async () => {
      await loadSettings();
      const start = await resolveStart(location.hash);
      if (start !== location.hash) location.replace(start);
      hash = location.hash;
      ready = true;
    })();
  });

  // The scene mounts once the 2D list has rendered (MAP-05) and stays mounted, hidden, on views without it.
  let sceneMounted = $state(false);
  const showScene = $derived(ready && sceneWanted(route.view));
  $effect(() => { if (showScene && map.status === 'ready') sceneMounted = true; });
  const demo = import.meta.env.MODE === 'demo';

  // Map events (MAP-09a to MAP-09d): a stored review, lab run, or teach-back plays on the Grid or the Review queue,
  // here, so leaving the view keeps it going. Stamps and stickers clear when the view changes (MAP-13a, MAP-13b).
  const eventView = $derived(ready && (route.view === 'grid' || route.view === 'review'));
  $effect(() => { void route.view; untrack(clearMarks); });
  $effect(() => { if (eventView && mapEvents.pending > 0) untrack(() => { void playMapEvents(); }); });

  $effect(() => { if (ready) rememberView(hash); });
  $effect(() => { if (ready) { void hash; void refreshStatus(); } });
</script>

<svelte:window onhashchange={() => (hash = location.hash)} />

<div class="app" data-view={route.view} data-scene={showScene} data-narrow={layout.narrow}>
  {#if sceneMounted}<SceneStage shown={showScene} />{/if}
  <header class="chrome">
    {#if ready}<TickerBand />{/if}
    <div class="mast">
      <h1 class="wordmark display">{text(strings.app.name)}</h1>
      {#if ready}<StatusStrip />{/if}
    </div>
    <div class="bar">
      <nav class="navcells" aria-label={text(strings.nav.group)}>
        {#each navItems as n (n.view)}
          <a href={n.href} aria-current={route.view === n.view ? 'page' : undefined}>{text(n.label)}</a>
        {/each}
      </nav>
      {#if demo}<span class="sticker" data-testid="demo-sticker">{text(strings.app.demo)}</span>{/if}
      <div class="appearance">
        <IntensityDial />
        <PlainLabelsToggle />
      </div>
    </div>
  </header>
  <!-- One polite line of facts per map event (A11Y-05). -->
  <p class="sr-only" role="status" aria-live="polite" data-testid="event-line">{mapEvents.latest.map(logText).join('. ')}</p>
  <main class="desk">
    {#if ready}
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
</div>
