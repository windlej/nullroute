// Layout state for the full-bleed scene (MAP-11): the free area the windows leave, the narrow breakpoint, and the
// Scene toggle under 900 px.
import type { Rect } from '../../scene/camera.ts';

export const NARROW_QUERY = '(max-width: 899px)';
const mq = typeof matchMedia === 'function' ? matchMedia(NARROW_QUERY) : undefined;

export const layout = $state({
  free: null as Rect | null,
  narrow: mq?.matches ?? false,
  /** Under 900 px the list is the default view; the scene opens on request. */
  sceneOpen: false,
});
mq?.addEventListener('change', (e) => { layout.narrow = e.matches; });

/** Whether the scene shows on this route at this width. */
export const sceneWanted = (view: string): boolean => (view === 'grid' || view === 'review' || view === 'outages') && (!layout.narrow || layout.sceneOpen);

/** Attachment: reports the element's viewport rectangle as the free area while it is mounted. */
export function trackFree(node: HTMLElement): () => void {
  const measure = () => {
    const r = node.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return;
    layout.free = { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) };
  };
  const ro = new ResizeObserver(measure);
  ro.observe(node);
  addEventListener('resize', measure);
  addEventListener('scroll', measure, true);
  measure();
  return () => { ro.disconnect(); removeEventListener('resize', measure); removeEventListener('scroll', measure, true); };
}
