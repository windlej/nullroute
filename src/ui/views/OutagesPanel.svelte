<script lang="ts">
  // Outages by incident (MAP-04b to MAP-04f, MAP-14). The scene sits behind the windows; selecting an incident
  // lights its concepts and fits the camera to them.
  import WindowFrame from '../components/WindowFrame.svelte';
  import { loadBundle } from '../../content/loader.ts';
  import { map, loadMap } from '../state/map.svelte.ts';
  import { outages, loadOutageLog, type IncidentRow } from '../state/outages.svelte.ts';
  import { getDb } from '../state/settings.svelte.ts';
  import { trackFree } from '../state/layout.svelte.ts';
  import { setFocusGraph, setFocusSet, incidentView } from '../state/focus.svelte.ts';
  import { durationText, clockText } from '../state/map-events.svelte.ts';
  import { isoDay } from '../state/forecast.svelte.ts';
  import { preferences } from '../state/preferences.svelte.ts';
  import { strings } from '../strings.ts';
  import type { Bundle } from '../../core/schema/index.ts';

  const text = (v: { themed: string; plain: string }) => (preferences.plainLabels ? v.plain : v.themed);
  let bundle = $state<Bundle | null>(null);
  let now = $state(Date.now());

  $effect(() => {
    void loadMap().then(() => { now = Date.now(); return loadOutageLog(getDb()); });
    void loadBundle().then((b) => { bundle = b; }).catch(() => { /* the map status reports the failure */ });
    return () => setFocusSet(null, null);
  });
  // The focus state works over every concept, as on the Grid (MAP-08).
  $effect(() => {
    setFocusGraph(map.rows.map((r) => r.id), map.rows.flatMap((r) => r.prereqs.map((p) => ({ from: p.id, to: r.id }))));
  });

  const titleOf = (id: string) => bundle?.concepts.find((c) => c.id === id)?.title ?? id;
  const dueOf = (id: string) => map.rows.find((r) => r.id === id)?.due ?? 0;
  const labsOf = (id: string) => bundle?.labs.filter((l) => l.concepts.includes(id)) ?? [];
  const hasRubric = (id: string) => (bundle?.concepts.find((c) => c.id === id)?.rubric?.key_points.length ?? 0) > 0;
  const outageOf = (key: string) => outages.active.find((o) => o.key === key);
  const ends = (o: { kind: 'link' | 'node'; target: string }) => (o.kind === 'link' ? o.target.split('>') : [o.target]);
  /** Every concept an incident involves: both ends of its links and its nodes. */
  const conceptsOf = (i: IncidentRow) => [...new Set(i.members.flatMap((k) => { const o = outageOf(k); return o ? ends(o) : []; }))];
  const largest = $derived(outages.incidents.reduce((m, i) => Math.max(m, i.blastRadius), 0));

  function show(i: IncidentRow): void {
    if (incidentView.key === i.key) setFocusSet(null, null);
    else setFocusSet(i.key, conceptsOf(i));
  }
</script>

<section class="grid-view outages-view">
  {#if map.status === 'error'}
    <div class="panel wide" role="alert">
      <p>{text(strings.outages.loadError.what)}</p>
      <p>{text(strings.outages.loadError.where)}</p>
      <p>{text(strings.outages.loadError.fix)}</p>
    </div>
  {:else}
    <div class="col-left">
      <WindowFrame title={text(strings.outages.title)} level={2} class="incidents-window">
        {#if map.status === 'ready' && bundle}
          <p role="status" data-testid="outage-summary">{text(strings.outages.incidents)} {outages.incidents.length}, {text(strings.outages.outagesLabel)} {outages.active.length}, {text(strings.outages.largest)} {largest}</p>
          {#if outages.incidents.length === 0}
            <p>{text(strings.outages.empty.text)}</p>
            <a class="button" href="#/grid">{text(strings.outages.empty.action)}</a>
          {:else}
            <ol class="outage-list">
              {#each outages.incidents as inc, n (inc.key)}
                <li data-testid="incident" data-blast={inc.blastRadius} data-state={inc.state} data-shown={incidentView.key === inc.key}>
                  <WindowFrame title={`${text(strings.outages.incident)}: ${inc.roots.map(titleOf).join(', ')}`} class="outage">
                    {#snippet extra()}<span class="outage-no">{String(n + 1).padStart(2, '0')}</span>{/snippet}
                    <p class="blast-line">{text(strings.outages.blast)}: <span class="bignum" data-testid="blast">{inc.blastRadius}</span></p>
                    <dl class="node-facts">
                      <dt>{text(strings.outages.state)}</dt>
                      <dd data-testid="incident-state"><span class="tag">{text(inc.state === 'working' ? strings.outages.stateWorking : strings.outages.stateOpen)}</span></dd>
                      <dt>{text(strings.outages.opened)}</dt>
                      <dd data-testid="incident-opened">{isoDay(inc.openedAt)} {clockText(inc.openedAt)}</dd>
                      <dt>{text(strings.outages.timeOpen)}</dt>
                      <dd data-testid="incident-open">{durationText(now - inc.openedAt)}</dd>
                      <dt>{text(strings.outages.members)}</dt>
                      <dd>
                        <ul>
                          {#each inc.members as k (k)}
                            {@const o = outageOf(k)}
                            {#if o}<li data-testid="incident-member">{text(o.kind === 'link' ? strings.outages.kindLink : strings.outages.kindNode)}: {ends(o).map(titleOf).join(' > ')}</li>{/if}
                          {/each}
                        </ul>
                      </dd>
                    </dl>
                    {#each inc.estimates as e (e.root)}
                      <p class="estimate" data-testid="incident-estimate"><span class="tag">{text(strings.outages.estimate)}</span> {e.clears} {text(strings.outages.estimateOf)} {e.of} {text(strings.outages.estimateIf)} {titleOf(e.root)} {text(strings.outages.estimateRated)}</p>
                    {/each}
                    <p><button type="button" aria-pressed={incidentView.key === inc.key} data-testid="incident-show" onclick={() => show(inc)}>{text(strings.outages.show)}</button></p>
                    <h4>{text(strings.outages.fix)}</h4>
                    <ul class="fixes">
                      {#each inc.causes as c (c)}
                        <li data-testid="fix-cause" data-concept={c}>
                          <span class="fix-concept">{titleOf(c)}</span>
                          <a class="button primary" href={`#/review/${c}`}>{text(strings.outages.review)} ({dueOf(c)} {text(strings.outages.due)})</a>
                          {#each labsOf(c) as l (l.id)}
                            <a class="button" href={`#/lab/${l.id}`}>{text(strings.outages.lab)}: {l.title}</a>
                          {/each}
                          {#if hasRubric(c)}
                            <a class="button" href={`#/teachback/${c}`}>{text(strings.outages.teachback)}</a>
                          {/if}
                        </li>
                      {/each}
                    </ul>
                  </WindowFrame>
                </li>
              {/each}
            </ol>
          {/if}
        {/if}
      </WindowFrame>
    </div>
    <!-- The scene shows here (MAP-14). -->
    <div class="free-area" aria-hidden="true" {@attach trackFree}></div>
    <div class="col-right">
      <!-- MAP-04e: cleared outages, newest first. -->
      <WindowFrame title={text(strings.outages.log)} class="log-window" testid="outage-log">
        {#snippet extra()}<span class="count-badge">{outages.log.length}</span>{/snippet}
        {#if outages.log.length === 0}
          <p>{text(strings.outages.logEmpty.text)}</p>
          <a class="button" href="#/grid">{text(strings.outages.logEmpty.action)}</a>
        {:else}
          <ol class="outage-log">
            {#each outages.log as o (o.id)}
              <li data-testid="log-row">
                <span class="log-target">{text(o.kind === 'link' ? strings.outages.kindLink : strings.outages.kindNode)}: {ends(o).map(titleOf).join(' > ')}</span>
                <dl class="node-facts">
                  <dt>{text(strings.outages.logRaised)}</dt><dd data-testid="log-raised">{isoDay(o.raisedAt)} {clockText(o.raisedAt)}</dd>
                  <dt>{text(strings.outages.logCleared)}</dt><dd data-testid="log-cleared">{isoDay(o.clearedAt)} {clockText(o.clearedAt)}</dd>
                  <dt>{text(strings.outages.logOpen)}</dt><dd data-testid="log-open">{durationText(o.clearedAt - o.raisedAt)}</dd>
                </dl>
              </li>
            {/each}
          </ol>
        {/if}
      </WindowFrame>
    </div>
  {/if}
</section>
