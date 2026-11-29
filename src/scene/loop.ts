// Render on demand (MAP-05, A11Y-02, A11Y-03). The frame loop runs only while something animates and motion is
// allowed. It never runs for idle camera drift. Steps change at most three times per second.
import { SPARK_STEPS_PER_SECOND } from './sparks.ts';

export interface Loop {
  /** Tell the loop whether any visible node or link needs the Aging blink or Down shake. */
  setAnimated(on: boolean): void;
  /** The reduced-motion source from ui, passed in as a parameter. false stops the loop. */
  setMotion(allowed: boolean): void;
  /** Animation frames requested since creation, for tests. */
  frames(): number;
  stop(): void;
}

export function createLoop(draw: (step: number) => void): Loop {
  let animated = false;
  let motion = true;
  let raf = 0;
  let last = -1;
  let frames = 0;

  const tick = (now: number) => {
    raf = 0;
    if (!animated || !motion) return;
    frames += 1;
    const step = Math.floor((now / 1000) * SPARK_STEPS_PER_SECOND);
    if (step !== last) { last = step; draw(step); }
    raf = requestAnimationFrame(tick);
  };
  const sync = () => {
    if (animated && motion) { if (raf === 0) raf = requestAnimationFrame(tick); }
    else {
      if (raf !== 0) { cancelAnimationFrame(raf); raf = 0; }
      if (last !== -1) { last = -1; draw(0); } // settle on the static frame
    }
  };
  return {
    setAnimated(on) { animated = on; sync(); },
    setMotion(allowed) { motion = allowed; sync(); },
    frames: () => frames,
    stop() { animated = false; sync(); },
  };
}
