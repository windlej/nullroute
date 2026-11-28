import { describe, it, expect, afterEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { checkDag } from '../../src/core/graph/dag.ts';
import { buildContent } from '../../scripts/build-content.ts';

const n = (id: string, ...prerequisites: string[]) => ({ id, prerequisites });

describe('checkDag (CNT-02a, CNT-02b)', () => {
  it('accepts an acyclic graph', () => {
    expect(checkDag([n('a'), n('b', 'a'), n('c', 'a', 'b')])).toEqual({ missing: [], cycles: [] });
  });
  it('reports the full cycle path', () => {
    const r = checkDag([n('a', 'c'), n('b', 'a'), n('c', 'b')]);
    expect(r.cycles).toHaveLength(1);
    expect(r.cycles[0]).toEqual(['a', 'c', 'b', 'a']);
  });
  it('reports a self-loop', () => {
    expect(checkDag([n('a', 'a')]).cycles).toEqual([['a', 'a']]);
  });
  it('reports a cycle that does not include the first node', () => {
    const r = checkDag([n('root'), n('x', 'y'), n('y', 'x', 'root')]);
    expect(r.cycles).toEqual([['x', 'y', 'x']]);
  });
  it('reports a missing prerequisite with the node and the id', () => {
    expect(checkDag([n('a', 'ghost')]).missing).toEqual([{ id: 'a', prerequisite: 'ghost' }]);
  });
  it('does not follow missing prerequisites into cycles', () => {
    expect(checkDag([n('a', 'ghost')]).cycles).toEqual([]);
  });
  it('is deterministic regardless of input order', () => {
    const a = checkDag([n('a', 'c'), n('b', 'a'), n('c', 'b')]);
    const b = checkDag([n('c', 'b'), n('b', 'a'), n('a', 'c')]);
    expect(a).toEqual(b);
  });
});

describe('build integration', () => {
  const base = path.resolve(import.meta.dirname, '../fixtures/content-bad/base');
  const tmps: string[] = [];
  afterEach(() => { while (tmps.length) fs.rmSync(tmps.pop()!, { recursive: true, force: true }); });
  const run = (fn: (dir: string) => void) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nr-dag-'));
    tmps.push(dir);
    fs.cpSync(base, dir, { recursive: true });
    fn(dir);
    return buildContent({ roots: [dir], root: dir }).errors.join('\n');
  };
  const edit = (dir: string, rel: string, fn: (s: string) => string) => {
    const p = path.join(dir, rel);
    fs.writeFileSync(p, fn(fs.readFileSync(p, 'utf8')));
  };
  it('a fixture cycle prints the full path', () => {
    const out = run((d) => edit(d, 'concepts/fx-a.md', (s) => s.replace('prerequisites: []', 'prerequisites: [fx-b]')));
    expect(out).toMatch(/prerequisite cycle: fx-a -> fx-b -> fx-a/);
  });
  it('a prerequisite naming a missing id fails with the file path and the id', () => {
    const out = run((d) => edit(d, 'concepts/fx-b.md', (s) => s.replace('prerequisites: [fx-a]', 'prerequisites: [fx-a, ghost]')));
    expect(out).toMatch(/concepts\/fx-b\.md: prerequisite "ghost" does not exist/);
  });
});
