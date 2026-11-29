export const MISCONCEPTION_PENALTY = 0.1;

export interface TeachbackTicks { keyPoints: number; keyPointHits: number; misconceptionHits: number }

/** Hits over key points, minus 0.1 per misconception ticked, floored at 0 (scoring.md). */
export function teachbackScore(t: TeachbackTicks): number {
  if (t.keyPoints <= 0) return 0;
  return Math.max(0, t.keyPointHits / t.keyPoints - MISCONCEPTION_PENALTY * t.misconceptionHits);
}
