// Concept page state (CNT-08). Reads only; opening a concept writes nothing (SCR-02, CL-049).
import { loadBundle } from '../../content/loader.ts';
import type { Bundle } from '../../core/schema/index.ts';
import { settings, loadSettings } from './settings.svelte.ts';

type BundleConcept = Bundle['concepts'][number];
type BundleView = Bundle['platform_views'][number];
type BundleLab = Bundle['labs'][number];

export const conceptPage = $state({
  status: 'loading' as 'loading' | 'ready' | 'missing' | 'error',
  id: '',
  concept: null as BundleConcept | null,
  views: [] as BundleView[],
  /** Labs whose `concepts` list includes this concept (LAB-13b). */
  labs: [] as BundleLab[],
});

export async function openConcept(id: string): Promise<void> {
  conceptPage.status = 'loading';
  conceptPage.id = id;
  try {
    await loadSettings();
    const bundle = await loadBundle();
    const concept = bundle.concepts.find((c) => c.id === id) ?? null;
    conceptPage.concept = concept;
    // Platform views for platforms the user has enabled (PLT-02c, PLT-06).
    conceptPage.views = concept
      ? bundle.platform_views.filter((v) => v.concept === id && settings.enabledPlatforms.includes(v.platform))
      : [];
    conceptPage.labs = concept ? bundle.labs.filter((l) => l.concepts.includes(id)) : [];
    conceptPage.status = concept ? 'ready' : 'missing';
  } catch {
    conceptPage.status = 'error';
  }
}
