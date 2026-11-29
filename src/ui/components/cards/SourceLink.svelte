<script lang="ts">
  import { loadBundle } from '../../../content/loader.ts';
  import type { Card, Reference } from '../../../core/schema/index.ts';
  import { preferences } from '../../state/preferences.svelte.ts';
  import { strings } from '../../strings.ts';

  let { card }: { card: Card } = $props();
  const text = (v: { themed: string; plain: string }) => (preferences.plainLabels ? v.plain : v.themed);

  let found = $state<(Reference & { platform?: string }) | null>(null);
  $effect(() => {
    const key = card.ref;
    found = null;
    if (!key) return;
    void loadBundle().then((b) => {
      const c = b.concepts.find((x) => x.id === card.concept);
      const own = c?.references.find((r) => r.key === key);
      if (own) { found = own; return; }
      for (const v of b.platform_views.filter((x) => x.concept === card.concept)) {
        const r = v.references.find((x) => x.key === key);
        if (r) { found = { ...r, platform: v.platform }; return; }
      }
    }).catch(() => { found = null; });
  });
</script>

{#if found}
  <p class="source" data-testid="source-link">
    {text(strings.references.source)}:
    <a href={found.url} target="_blank" rel="noopener noreferrer">{found.title}</a>
    {#if found.platform}<span class="tag">{found.platform}</span>{/if}
  </p>
{/if}
