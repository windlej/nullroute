// Single reduced-motion source (A11Y-02). Combines the OS preference and the
// intensity dial. CSS reads it from the root attribute data-reduced-motion.
import { preferences } from './preferences.svelte.ts';

const query =
  typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : undefined;

let osReduced = $state(query?.matches ?? false);
query?.addEventListener('change', (e) => {
  osReduced = e.matches;
});

/** True when the OS asks for reduced motion or the dial is at Plain. */
export function reducedMotion(): boolean {
  return osReduced || preferences.intensity === 0;
}

if (typeof document !== 'undefined') {
  $effect.root(() => {
    $effect(() => {
      document.documentElement.dataset.reducedMotion = String(reducedMotion());
    });
  });
}
