// Zoom level and selection shared by the 2D list and the 3D scene (MAP-03, A11Y-01).
import { map, select } from './map.svelte.ts';
import { visibleSet, type Zoom } from '../../scene/camera.ts';
import { loadGraph } from '../../content/loader.ts';

let links: { from: string; to: string }[] = [];
export const graphReady = $state({ loaded: false });
void loadGraph().then((g) => { links = g.links; graphReady.loaded = true; }).catch(() => undefined);

export const view = $state({ level: 'all' as 'all' | 'domain' | 'concept', domain: '' });

export function zoom(): Zoom {
  if (view.level === 'domain' && view.domain) return { level: 'domain', domain: view.domain };
  if (view.level === 'concept' && map.selectedId) return { level: 'concept', concept: map.selectedId };
  return { level: 'all' };
}

export function setLevel(level: 'all' | 'domain' | 'concept'): void {
  view.level = level;
  if (level === 'domain' && !view.domain) view.domain = map.rows[0]?.domain ?? '';
}

export function setDomain(domain: string): void {
  view.domain = domain;
}

export { select as selectConcept };

/** IDs shown at the current zoom level, for both views. */
export function visibleIds(): Set<string> {
  void graphReady.loaded;
  return visibleSet(zoom(), map.rows.map((r) => ({ id: r.id, domain: r.domain, x: 0, y: 0, z: 0 })), links);
}
