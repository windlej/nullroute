<script lang="ts">
  import { lab, openLab, resetLab } from '../state/lab.svelte.ts';
  import Terminal from '../components/lab/Terminal.svelte';
  import ObjectivesPanel from '../components/lab/ObjectivesPanel.svelte';
  import Topology2D from '../components/lab/Topology2D.svelte';
  import LabScene from '../components/lab/LabScene.svelte';
  import TraceList from '../components/lab/TraceList.svelte';
  import HintLadder from '../components/lab/HintLadder.svelte';
  import ReferencesPanel from '../components/ReferencesPanel.svelte';
  import { preferences } from '../state/preferences.svelte.ts';
  import { strings } from '../strings.ts';

  let { id }: { id: string } = $props();
  const text = (v: { themed: string; plain: string }) => (preferences.plainLabels ? v.plain : v.themed);

  $effect(() => { void openLab(id); });
</script>

<section class="lab">
  {#if lab.status === 'loading'}
    <p>{text(strings.lab.loading)}</p>
  {:else if lab.status !== 'ready' || !lab.def}
    <div class="panel" role="alert">
      <p>{text(strings.lab.notFound.what)} <code>{id}</code></p>
      <p>{text(strings.lab.notFound.where)}</p>
      <p>{text(strings.lab.notFound.fix)}</p>
    </div>
  {:else}
    <h2 class="display">{lab.def.title}</h2>
    <p class="lab-meta">{text(strings.lab.stage)} {lab.def.stage} · {lab.def.est_minutes} {text(strings.lab.minutes)}</p>
    <div class="panel lab-block">
      <h3>{text(strings.lab.story)}</h3>
      <p class="story">{lab.def.story}</p>
    </div>
    <div class="panel lab-block lab-visual">
      <h3>{text(strings.lab.topology)}</h3>
      <Topology2D />
      <h3>{text(strings.lab.scene3d)}</h3>
      <LabScene />
    </div>
    <div class="lab-grid">
      <div class="lab-main">
        <div role="group" class="lab-tabs" aria-label={text(strings.lab.terminals)}>
          {#each lab.terminals as t (t.nodeId)}
            <button type="button" data-testid={`lab-tab-${t.nodeId}`} aria-pressed={lab.active === t.nodeId} onclick={() => (lab.active = t.nodeId)}>{t.nodeId}</button>
          {/each}
        </div>
        <Terminal />
        <TraceList />
        <p>
          <button type="button" data-testid="lab-reset" onclick={resetLab}>{text(strings.lab.reset)}</button>
          <small>{text(strings.lab.resetNote)}</small>
        </p>
      </div>
      <div class="lab-side">
        <ObjectivesPanel />
        {#if lab.complete}
          <div class="panel lab-block" role="status" data-testid="lab-complete">
            <p>{text(strings.lab.complete)}</p>
            {#if lab.def.walkthrough}
              <h3>{text(strings.lab.walkthrough)}</h3>
              <p class="story">{lab.def.walkthrough}</p>
            {/if}
          </div>
        {/if}
        <HintLadder />
        <ReferencesPanel concept={lab.def.references} views={[]} />
      </div>
    </div>
  {/if}
</section>
