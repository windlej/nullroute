// Flat materials only (STY-03a). Color is never the only carrier of state: marks and line styles differ too.
import { LineBasicMaterial, LineDashedMaterial, MeshBasicMaterial } from 'three';
import type { Health } from '../core/scoring/health.ts';

export interface HealthStyle {
  fill: number;
  /** Link line style, one distinct style per state (visual-identity.md). */
  link: 'solid' | 'dashed' | 'broken' | 'dotted' | 'dotted-thin';
  dash: number;
  gap: number;
}

export const HEALTH_STYLE: Record<Health, HealthStyle> = {
  healthy: { fill: 0xf7f3e8, link: 'solid', dash: 1, gap: 0 },
  aging: { fill: 0xffb800, link: 'dashed', dash: 2, gap: 1.5 },
  down: { fill: 0xff3b1f, link: 'broken', dash: 3, gap: 4 },
  locked: { fill: 0xa59f8f, link: 'dotted', dash: 0.4, gap: 0.8 },
  unseen: { fill: 0xf7f3e8, link: 'dotted-thin', dash: 0.25, gap: 1.2 },
};

export const nodeColor = (h: Health): number => HEALTH_STYLE[h].fill;

export function nodeMaterial(): MeshBasicMaterial {
  return new MeshBasicMaterial({ color: 0xffffff });
}

export function linkMaterial(h: Health): LineBasicMaterial | LineDashedMaterial {
  const s = HEALTH_STYLE[h];
  if (s.link === 'solid') return new LineBasicMaterial({ color: h === 'locked' || h === 'unseen' ? 0xa59f8f : 0x15130f });
  return new LineDashedMaterial({ color: h === 'down' ? 0xff3b1f : h === 'aging' ? 0x15130f : 0xa59f8f, dashSize: s.dash, gapSize: s.gap });
}
