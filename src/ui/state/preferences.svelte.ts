// Intensity dial and plain-labels toggle (STY-01, STY-02). Persistence is T63.
export type Intensity = 0 | 1 | 2;

export const preferences = $state<{ intensity: Intensity; plainLabels: boolean }>({
  intensity: 1,
  plainLabels: false,
});

if (typeof document !== 'undefined') {
  $effect.root(() => {
    $effect(() => {
      const root = document.documentElement;
      root.classList.remove('intensity-0', 'intensity-1', 'intensity-2');
      root.classList.add(`intensity-${preferences.intensity}`);
    });
  });
}
