<script lang="ts">
  import WindowFrame from '../components/WindowFrame.svelte';
  import { conceptPage, openConcept } from '../state/concept.svelte.ts';
  import ReferencesPanel from '../components/ReferencesPanel.svelte';
  import { preferences } from '../state/preferences.svelte.ts';
  import { strings } from '../strings.ts';

  let { id }: { id: string } = $props();
  const text = (v: { themed: string; plain: string }) => (preferences.plainLabels ? v.plain : v.themed);

  $effect(() => { void openConcept(id); });
</script>

<section class="sheet">
  {#if conceptPage.status === 'loading'}
    <p>{text(strings.concept.loading)}</p>
  {:else if conceptPage.status !== 'ready' || !conceptPage.concept}
    <div class="panel wide" role="alert">
      <p>{text(strings.concept.notFound.what)} <code>{id}</code></p>
      <p>{text(strings.concept.notFound.where)}</p>
      <p>{text(strings.concept.notFound.fix)}</p>
    </div>
  {:else}
    {@const c = conceptPage.concept}
    <WindowFrame title={c.title} level={2} class="concept-block wide">
      <h3>{text(strings.concept.whyItMatters)}</h3>
      <p data-testid="why-it-matters">{c.why_it_matters}</p>
      {#if c.rubric}
        <p><a class="button" href={`#/teachback/${c.id}`}>{text(strings.teachback.link)}</a></p>
      {/if}
      <div data-testid="concept-body">
        <!-- eslint-disable-next-line svelte/no-at-html-tags -- build-time renderer escapes raw HTML (CNT-08) -->
        {@html c.body_html}
      </div>
    </WindowFrame>
    {#if conceptPage.labs.length > 0}
      <WindowFrame title={text(strings.concept.labs)} class="concept-block" testid="concept-labs">
        <ul>
          {#each conceptPage.labs as l (l.id)}
            <li><a href={`#/lab/${l.id}`}>{l.title}</a></li>
          {/each}
        </ul>
      </WindowFrame>
    {/if}
    <ReferencesPanel concept={c.references} views={conceptPage.views} />
    {#each conceptPage.views as v (v.platform)}
      <WindowFrame title={`${v.platform} ${v.release}`} class="concept-block">
        <div data-testid="platform-view">
          <p><span class="tag" data-testid="platform-tag">{v.platform}</span> <small>{v.release}</small></p>
          <!-- eslint-disable-next-line svelte/no-at-html-tags -- build-time renderer escapes raw HTML (CNT-08) -->
          {@html v.body_html}
        </div>
      </WindowFrame>
    {/each}
  {/if}
</section>
