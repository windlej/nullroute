<script lang="ts">
  import { lab } from '../../state/lab.svelte.ts';
  import { preferences } from '../../state/preferences.svelte.ts';
  import { strings } from '../../strings.ts';

  const text = (v: { themed: string; plain: string }) => (preferences.plainLabels ? v.plain : v.themed);
  const PAD = 30;
  const SCALE = 5;
  const nodes = $derived(lab.layout.nodes);
  const minX = $derived(Math.min(0, ...nodes.map((n) => n.x)));
  const minZ = $derived(Math.min(0, ...nodes.map((n) => n.z)));
  const px = (n: { x: number }) => (n.x - minX) * SCALE + PAD + 20;
  const py = (n: { z: number }) => (n.z - minZ) * SCALE + PAD;
  const width = $derived(Math.max(...nodes.map(px), 0) + PAD + 20);
  const height = $derived(Math.max(...nodes.map(py), 0) + PAD + 20);
  const at = $derived(new Map(nodes.map((n) => [n.id, n])));
  const onHop = (a: string, b: string) => lab.hop !== null && ((lab.hop.from === a && lab.hop.to === b) || (lab.hop.from === b && lab.hop.to === a));
  const hopValue = $derived(lab.hop ? `${lab.hop.from}>${lab.hop.to}` : '');
</script>

<div data-testid="topology-2d" data-hop={hopValue} data-playing={lab.playing}>
  <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={text(strings.lab.topologyLabel)} class="topology">
    {#each lab.layout.links as l, i (i)}
      {@const a = at.get(l.a)}
      {@const b = at.get(l.b)}
      {#if a && b}
        <line x1={px(a)} y1={py(a)} x2={px(b)} y2={py(b)} class="link" data-active={onHop(l.a, l.b)} />
      {/if}
    {/each}
    {#each nodes as n (n.id)}
      <g data-node={n.id} data-type={n.type} data-dropped={lab.dropAt === n.id} data-active={lab.hop?.to === n.id || lab.hop?.from === n.id}>
        {#if n.type === 'router'}
          <polygon points={`${px(n)},${py(n) - 16} ${px(n) + 20},${py(n)} ${px(n)},${py(n) + 16} ${px(n) - 20},${py(n)}`} class="node" />
        {:else if n.type === 'switch'}
          <rect x={px(n) - 22} y={py(n) - 10} width="44" height="20" class="node switch" />
        {:else}
          <rect x={px(n) - 16} y={py(n) - 14} width="32" height="28" class="node" />
        {/if}
        <text x={px(n)} y={py(n) + 4} text-anchor="middle" class="node-label">{n.id}</text>
        <text x={px(n)} y={py(n) + 30} text-anchor="middle" class="node-type">{n.type}</text>
        {#if lab.dropAt === n.id}
          <text x={px(n)} y={py(n) - 22} text-anchor="middle" class="drop-mark">X</text>
        {/if}
      </g>
    {/each}
    {#if lab.hop}
      {@const a = at.get(lab.hop.from)}
      {@const b = at.get(lab.hop.to)}
      {#if a && b}
        <rect x={(px(a) + px(b)) / 2 - 5} y={(py(a) + py(b)) / 2 - 5} width="10" height="10" class="packet" data-testid="packet-marker" />
      {/if}
    {/if}
  </svg>
</div>
