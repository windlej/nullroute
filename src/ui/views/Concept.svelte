<script lang="ts">
  import { conceptPage, openConcept } from '../state/concept.svelte.ts';
  import ReferencesPanel from '../components/ReferencesPanel.svelte';
  import { preferences } from '../state/preferences.svelte.ts';
  import { strings } from '../strings.ts';

  let { id }: { id: string } = $props();
  const text = (v: { themed: string; plain: string }) => (preferences.plainLabels ? v.plain : v.themed);

  $effect(() => { void openConcept(id); });
</script>

<section>
  {#if conceptPage.status === 'loading'}
    <p>{text(strings.concept.loading)}</p>
  {:else if conceptPage.status !== 'ready' || !conceptPage.concept}
    <div class="panel" role="alert">
      <p>{text(strings.concept.notFound.what)} <code>{id}</code></p>
      <p>{text(strings.concept.notFound.where)}</p>
      <p>{text(strings.concept.notFound.fix)}</p>
    </div>
  {:else}
    {@const c = conceptPage.concept}
    <h2 class="display">{c.title}</h2>
    {#if c.rubric}
      <p><a href={`#/teachback/${c.id}`}>{text(strings.teachback.link)}</a></p>
    {/if}
    <div class="panel concept-block">
      <h3>{text(strings.concept.whyItMatters)}</h3>
      <p data-testid="why-it-matters">{c.why_it_matters}</p>
    </div>
    <div class="panel concept-block" data-testid="concept-body">
      <!-- eslint-disable-next-line svelte/no-at-html-tags -- build-time renderer escapes raw HTML (CNT-08) -->
      {@html c.body_html}
    </div>
    {#if conceptPage.labs.length > 0}
      <div class="panel concept-block" data-testid="concept-labs">
        <h3>{text(strings.concept.labs)}</h3>
        <ul>
          {#each conceptPage.labs as l (l.id)}
            <li><a href={`#/lab/${l.id}`}>{l.title}</a></li>
          {/each}
        </ul>
      </div>
    {/if}
    <ReferencesPanel concept={c.references} views={conceptPage.views} />
    {#each conceptPage.views as v (v.platform)}
      <div class="panel concept-block" data-testid="platform-view">
        <p><span class="tag" data-testid="platform-tag">{v.platform}</span> <small>{v.release}</small></p>
        <!-- eslint-disable-next-line svelte/no-at-html-tags -- build-time renderer escapes raw HTML (CNT-08) -->
        {@html v.body_html}
      </div>
    {/each}
  {/if}
</section>
