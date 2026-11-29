import { describe, it, expect } from 'vitest';
import { visibleSet, frameFor } from '../../src/scene/camera.ts';
import { pickId } from '../../src/scene/picking.ts';

const nodes = [
  { id: 'a', domain: 'x', x: 0, y: 0, z: 0 }, { id: 'b', domain: 'x', x: 10, y: 8, z: 0 },
  { id: 'c', domain: 'y', x: 50, y: 0, z: 50 },
];
const links = [{ from: 'a', to: 'b' }, { from: 'b', to: 'c' }];

describe('zoom levels (MAP-03)', () => {
  it('all domains shows every node', () => {
    expect([...visibleSet({ level: 'all' }, nodes, links)].sort()).toEqual(['a', 'b', 'c']);
  });
  it('one domain shows that domain', () => {
    expect([...visibleSet({ level: 'domain', domain: 'x' }, nodes, links)].sort()).toEqual(['a', 'b']);
  });
  it('one concept shows it and its direct neighbors', () => {
    expect([...visibleSet({ level: 'concept', concept: 'b' }, nodes, links)].sort()).toEqual(['a', 'b', 'c']);
    expect([...visibleSet({ level: 'concept', concept: 'a' }, nodes, links)].sort()).toEqual(['a', 'b']);
  });
  it('frames the visible nodes: target is their center and the distance grows with spread', () => {
    const small = frameFor(nodes.slice(0, 1));
    const big = frameFor(nodes);
    expect(small.target).toEqual([0, 0, 0]);
    expect(big.distance).toBeGreaterThan(small.distance);
  });
});

describe('picking (MAP-03)', () => {
  it('maps an instance index to a node id', () => {
    expect(pickId({ userData: { ids: ['p', 'q'] } } as never, 1)).toBe('q');
    expect(pickId({ userData: { ids: ['p'] } } as never, 5)).toBeNull();
    expect(pickId({ userData: { ids: ['p'] } } as never, undefined)).toBeNull();
  });
});
