import { describe, it, expect } from 'vitest';
import { stateTransitions, outageTransitions, durationParts } from '../../src/core/scoring/transitions.ts';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

describe('stateTransitions (MAP-13a)', () => {
  it('yields nothing when no health state changes', () => {
    const rows = [{ id: 'a', health: 'aging' as const, M: 0.6 }, { id: 'b', health: 'healthy' as const, M: 0.9 }];
    expect(stateTransitions(rows, [{ id: 'a', health: 'aging', M: 0.7 }, { id: 'b', health: 'healthy', M: 0.95 }])).toEqual([]);
  });
  it('yields old state, new state, and the M change for each concept whose state changed', () => {
    const t = stateTransitions(
      [{ id: 'a', health: 'aging', M: 0.66 }, { id: 'b', health: 'down', M: 0.3 }],
      [{ id: 'a', health: 'healthy', M: 0.8 }, { id: 'b', health: 'down', M: 0.31 }],
    );
    expect(t).toHaveLength(1);
    expect(t[0]!.id).toBe('a');
    expect(t[0]!.from).toBe('aging');
    expect(t[0]!.to).toBe('healthy');
    expect(t[0]!.dM).toBeCloseTo(0.14, 10);
  });
  it('ignores concepts missing from either side', () => {
    expect(stateTransitions([{ id: 'a', health: 'down', M: 0.1 }], [{ id: 'z', health: 'healthy', M: 1 }])).toEqual([]);
  });
});

describe('outageTransitions (MAP-13b)', () => {
  it('reports raised and cleared outages, with time open for a clear', () => {
    const before = [{ key: 'link:a>b', kind: 'link' as const, target: 'a>b', raisedAt: 0 }, { key: 'node:c', kind: 'node' as const, target: 'c', raisedAt: 5 }];
    const after = [{ key: 'node:c', kind: 'node' as const, target: 'c', raisedAt: 5 }, { key: 'link:d>e', kind: 'link' as const, target: 'd>e', raisedAt: 7 }];
    const t = outageTransitions(before, after, 2 * DAY + 4 * HOUR);
    expect(t.cleared).toEqual([{ key: 'link:a>b', kind: 'link', target: 'a>b', openMs: 2 * DAY + 4 * HOUR }]);
    expect(t.raised).toEqual([{ key: 'link:d>e', kind: 'link', target: 'd>e' }]);
  });
});

describe('durationParts', () => {
  it('splits milliseconds into days, hours, and minutes, floored', () => {
    expect(durationParts(2 * DAY + 4 * HOUR + 59_999)).toEqual({ d: 2, h: 4, min: 0 });
    expect(durationParts(90 * 60_000)).toEqual({ d: 0, h: 1, min: 30 });
    expect(durationParts(-5)).toEqual({ d: 0, h: 0, min: 0 });
  });
});
