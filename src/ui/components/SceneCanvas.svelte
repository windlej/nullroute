<script lang="ts">
  import { onMount } from 'svelte';
  import { loadGraph } from '../../content/loader.ts';
  import { map } from '../state/map.svelte.ts';
  import { outages } from '../state/outages.svelte.ts';
  import { reducedMotion } from '../state/motion.svelte.ts';
  import { zoom, visibleIds } from '../state/selection.svelte.ts';
  import { layout } from '../state/layout.svelte.ts';
  import { preferences } from '../state/preferences.svelte.ts';
  import { focus, dimOf, setFocus, incidentView } from '../state/focus.svelte.ts';
  import { forecastState, projectedRows, projection } from '../state/forecast.svelte.ts';
  import { propagation, propagatedRows } from '../state/propagation.svelte.ts';
  import type { SceneHandle } from '../../scene/index.ts';
  import { nodeConsole } from './NodeConsole.svelte';
  import { mapEvents, stampText, durationText } from '../state/map-events.svelte.ts';
  import { strings } from '../strings.ts';

  let canvas: HTMLCanvasElement | undefined = $state();
  let host: HTMLDivElement | undefined = $state();
  let handle = $state.raw<SceneHandle | null>(null);
  /** Screen position of each visible node, for the name labels and tests. */
  let positions = $state<Record<string, [number, number]>>({});
  const titles = $derived(Object.fromEntries(map.rows.map((r) => [r.id, r.title])));
  const EMPHASIS = ['healthy', 'locked', 'unseen', 'aging', 'down'];
  /** Labels placed below their node, or above when that collides; a label that fits neither stays off (the list has it). */
  const labels = $derived.by(() => {
    const healthOf = Object.fromEntries(map.rows.map((r) => [r.id, r.health]));
    const rank = (id: string) => (id === map.selectedId ? 10 : EMPHASIS.indexOf(healthOf[id] ?? 'unseen'));
    const placed: { x: number; y: number; w: number; h: number }[] = [];
    const out: { id: string; x: number; y: number }[] = [];
    for (const [id, [x, y]] of Object.entries(positions).sort((a, b) => rank(b[0]) - rank(a[0]) || a[0].localeCompare(b[0]))) {
      const w = (titles[id] ?? id).length * 7.4 + 16, h = 22;
      const f = layout.free;
      for (const dy of [34, -56]) {
        const lx = f ? Math.min(Math.max(x, f.x + w / 2), f.x + f.w - w / 2) : x;
        const r = { x: lx - w / 2, y: y + dy, w, h };
        if (f && (r.y < f.y || r.y + h > f.y + f.h)) continue;
        if (placed.some((p) => r.x < p.x + p.w + 4 && p.x < r.x + r.w + 4 && r.y < p.y + p.h + 2 && p.y < r.y + r.h + 2)) continue;
        placed.push(r);
        out.push({ id, x: lx, y: y + dy });
        break;
      }
    }
    return out;
  });

  const text = (v: { themed: string; plain: string }) => (preferences.plainLabels ? v.plain : v.themed);
  /** State-change stamps (MAP-13a): shown once the concept's packet has arrived, above the node. */
  const stamps = $derived(Object.values(mapEvents.stamps).filter((s) => !(s.id in propagation.held) && positions[s.id]));
  /** CLEARED stickers (MAP-13b): at a cleared link's midpoint, or on a cleared node. */
  const stickers = $derived(mapEvents.cleared.flatMap((c) => {
    const ends = c.kind === 'link' ? c.target.split('>') : [c.target];
    const pts = ends.map((e) => positions[e]);
    if (pts.some((p) => !p)) return [];
    const x = pts.reduce((a, p) => a + p![0], 0) / pts.length, y = pts.reduce((a, p) => a + p![1], 0) / pts.length;
    return [{ key: c.key, x, y, label: `${text(strings.events.cleared)} ${durationText(c.openMs)}` }];
  }));

  function publish(): void {
    if (!handle || !canvas) return;
    const p = handle.screenPositions();
    positions = p;
    canvas.dataset.positions = JSON.stringify(p);
  }

  // The free area the windows leave (MAP-11) and the Plain level (no floor shadows).
  $effect(() => {
    if (!handle) return;
    if (layout.free) handle.setFree({ ...layout.free });
  });
  $effect(() => { handle?.setPlain(preferences.intensity === 0); });

  // Review packets (MAP-09): drawn on the propagation's stepped schedule; none under reduced motion.
  $effect(() => {
    if (!handle || !canvas) return;
    handle.setPackets(propagation.packets);
    canvas.dataset.packets = String(propagation.packets.length);
    canvas.dataset.releaseLog = JSON.stringify(propagation.log);
  });

  // Highlight and dim (MAP-08): the stepped levels come from the shared focus state, so list and scene match.
  $effect(() => {
    if (!handle || !canvas) return;
    const dim = Object.fromEntries(map.rows.map((r) => [r.id, dimOf(r.id)]));
    handle.setDim(dim);
    canvas.dataset.focus = focus.id ?? '';
    canvas.dataset.dim = JSON.stringify(Object.fromEntries(map.rows.map((r) => [r.id, focus.level[r.id] ?? 0])));
  });

  // The incident shown on the map (MAP-14): the camera fits its concepts on the user's selection.
  $effect(() => {
    const fit = incidentView.ids;
    if (!handle || !canvas) return;
    handle.fitTo(fit ? [...fit] : null);
    canvas.dataset.fit = fit ? [...fit].sort().join(',') : '';
    publish();
  });

  // Arrival rings (MAP-13c): one ring steps out on each packet arrival; none at Plain or under reduced motion.
  let pulsed = 0;
  let seenLog = 0;
  $effect(() => {
    const log = propagation.log;
    if (!handle || !canvas) return;
    if (log.length < seenLog) seenLog = 0;
    const fresh = log.slice(seenLog);
    seenLog = log.length;
    if (fresh.length === 0 || preferences.intensity === 0 || reducedMotion()) return;
    for (const ids of fresh) handle.pulse(ids);
    pulsed += fresh.length;
    canvas.dataset.pulses = String(pulsed);
  });
  $effect(() => {
    if (!canvas) return;
    canvas.dataset.stamps = stamps.map((s) => s.id).sort().join(',');
    canvas.dataset.cleared = stickers.map((s) => s.key).sort().join(',');
  });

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
    publish();
  });

  // Health, due rings, and outage sparks follow the map state (MAP-01, MAP-04a).
  $effect(() => {
    if (!handle || !canvas) return;
    // Past 0 days the scrubber shows the projection (MAP-10).
    const rows = propagatedRows(projectedRows(map.rows));
    const nodes = Object.fromEntries(rows.map((r) => [r.id, r.health]));
    const due = Object.fromEntries(rows.map((r) => [r.id, r.due]));
    const links = rows.flatMap((r) => r.prereqs.map((p) => ({ from: p.id, to: r.id, health: p.health })));
    const p = forecastState.days > 0 ? projection() : null;
    const linkOutages = p
      ? p.outageKeys.filter((k) => k.startsWith('link:')).map((k) => k.slice(5))
      : outages.active.filter((o) => o.kind === 'link').map((o) => o.target);
    const misconceptions = rows.filter((r) => r.ladder.misconception).map((r) => r.id);
    canvas.dataset.links = handle.setHealth({ nodes, links, due, outages: linkOutages, misconceptions });
    canvas.dataset.misconceptions = misconceptions.join(',');
    canvas.dataset.health = JSON.stringify(nodes);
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
        h.onPick((id) => { map.selectedId = id; nodeConsole.open = true; });
        h.onLayout(publish);
        h.onHover(setFocus);
        const fit = () => { if (host!.clientWidth > 0) h.resize(host!.clientWidth, host!.clientHeight); };
        ro = new ResizeObserver(fit);
        ro.observe(host);
        fit();
        if (layout.free) h.setFree({ ...layout.free });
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
  <!-- Name labels follow the nodes. The list is the accessible equivalent, so these stay hidden from it. -->
  <div class="scene-labels" aria-hidden="true">
    {#each labels as l (l.id)}
      <span class="node-label" style:left={`${l.x}px`} style:top={`${l.y}px`} data-node={l.id} data-selected={l.id === map.selectedId} data-rel={focus.relation[l.id]} data-dim={focus.level[l.id] ?? 0}>{titles[l.id] ?? l.id}</span>
    {/each}
    {#each stamps as s (s.id)}
      <span class="stamp scene-stamp" data-node={s.id} style:left={`${positions[s.id]![0]}px`} style:top={`${positions[s.id]![1] - 84}px`}>{stampText(s)}</span>
    {/each}
    {#each stickers as k (k.key)}
      <span class="sticker cleared-sticker" data-key={k.key} style:left={`${k.x}px`} style:top={`${k.y}px`}>{k.label}</span>
    {/each}
  </div>
</div>
