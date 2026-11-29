<script lang="ts">
  import WindowFrame from './WindowFrame.svelte';
  import type { Reference } from '../../core/schema/index.ts';
  import { preferences } from '../state/preferences.svelte.ts';
  import { strings } from '../strings.ts';

  interface Entry extends Reference { platform?: string }
  let { concept, views }: { concept: Reference[]; views: { platform: string; references: Reference[] }[] } = $props();
  const text = (v: { themed: string; plain: string }) => (preferences.plainLabels ? v.plain : v.themed);

  const roles = [
    { id: 'primary', label: strings.references.primary },
    { id: 'reference', label: strings.references.reference },
    { id: 'further', label: strings.references.further },
  ] as const;
  const entries = $derived<Entry[]>([
    ...concept,
    ...views.flatMap((v) => v.references.map((r): Entry => ({ ...r, platform: v.platform }))),
  ]);
</script>

<WindowFrame title={text(strings.references.heading)} class="concept-block" testid="references-panel">
  {#each roles as role (role.id)}
    {@const group = entries.filter((e) => e.role === role.id)}
    {#if group.length}
      <h4 data-testid="reference-group">{text(role.label)}</h4>
      <ul>
        {#each group as e (`${e.platform ?? ''}/${e.key}`)}
          <li data-testid="reference-entry">
            <span class="tag" data-testid="reference-type">{e.type}</span>
            {#if e.platform}<span class="tag" data-testid="reference-platform">{e.platform}</span>{/if}
            <a href={e.url} target="_blank" rel="noopener noreferrer">{e.title}</a>
            {#if e.section}<span data-testid="reference-section">{text(strings.references.section)} {e.section}</span>{/if}
            <span data-testid="reference-verified">{text(strings.references.verified)} {e.verified}</span>
            {#if e.placeholder}<span class="tag">{text(strings.references.placeholder)}</span>{/if}
          </li>
        {/each}
      </ul>
    {/if}
  {/each}
</WindowFrame>
