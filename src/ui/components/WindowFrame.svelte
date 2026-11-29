<script lang="ts">
  // Retro window frame (STY-08): title bar with a label and three square buttons, flat fill, 2 px ink outline,
  // hard offset shadow from Print up. The first button collapses the body; the other two are ornaments.
  import type { Snippet } from 'svelte';
  import { preferences } from '../state/preferences.svelte.ts';
  import { strings } from '../strings.ts';

  let {
    title, level = 3, testid, class: cls = '', titleId, role, landmark = true, open = $bindable(true), extra, children,
  }: {
    title: string; level?: 2 | 3; testid?: string; class?: string; titleId?: string; role?: 'status' | 'region';
    /** false when an inner element already carries the region name, so landmarks stay unique. */
    landmark?: boolean; open?: boolean; extra?: Snippet; children: Snippet;
  } = $props();
  const uid = $props.id();
  const tid = $derived(titleId ?? `${uid}-title`);
  const text = (v: { themed: string; plain: string }) => (preferences.plainLabels ? v.plain : v.themed);
</script>

<section class={`window ${cls}`} data-testid={testid} data-open={open} aria-labelledby={landmark ? tid : undefined} {role}>
  <div class="titlebar">
    <svelte:element this={`h${level}`} id={tid} class="wtitle">{title}</svelte:element>
    <span class="wgrip" aria-hidden="true"></span>
    {#if extra}<span class="wextra">{@render extra()}</span>{/if}
    <span class="wbuttons">
      <button
        type="button" class="wbtn wcollapse" aria-expanded={open} aria-controls={`${uid}-body`}
        aria-label={`${text(open ? strings.window.collapse : strings.window.expand)} ${title}`}
        onclick={() => (open = !open)}
      ></button>
      <span class="wbtn" aria-hidden="true"></span>
      <span class="wbtn" aria-hidden="true"></span>
    </span>
  </div>
  <div id={`${uid}-body`} class="window-body" hidden={!open}>
    {@render children()}
  </div>
</section>
