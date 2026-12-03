<script lang="ts">
  import WindowFrame from '../components/WindowFrame.svelte';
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
    <WindowFrame title={lab.def.title} level={2} class="lab-block">
      {#snippet extra()}{text(strings.lab.stage)} {lab.def!.stage} · {lab.def!.est_minutes} {text(strings.lab.minutes)}{/snippet}
      <h3>{text(strings.lab.story)}</h3>
      <p class="story">{lab.def.story}</p>
    </WindowFrame>
    <WindowFrame title={text(strings.lab.topology)} class="lab-block lab-visual">
      <Topology2D />
      <h3>{text(strings.lab.scene3d)}</h3>
      <LabScene />
    </WindowFrame>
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
          <WindowFrame title={text(strings.lab.completeTitle)} class="lab-block" role="status" testid="lab-complete">
            <p>{text(strings.lab.complete)}</p>
            <p><a class="button" href="#/grid" data-testid="lab-grid-link">{text(strings.lab.gridLink)}</a></p>
            {#if lab.def.walkthrough}
              <h3>{text(strings.lab.walkthrough)}</h3>
              <p class="story">{lab.def.walkthrough}</p>
            {/if}
          </WindowFrame>
        {/if}
        <HintLadder />
        <ReferencesPanel concept={lab.def.references} views={[]} />
      </div>
    </div>
  {/if}
</section>
