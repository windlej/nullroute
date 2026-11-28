import { describe, it, expect, afterEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildContent } from '../../scripts/build-content.ts';
import { splitFrontmatter } from '../../scripts/frontmatter.ts';

const root = path.resolve(import.meta.dirname, '../..');
const base = path.join(root, 'tests/fixtures/content-bad/base');
const tmps: string[] = [];
afterEach(() => { while (tmps.length) fs.rmSync(tmps.pop()!, { recursive: true, force: true }); });

/** Copy the valid base tree to a temp dir, apply a mutation, and build it. */
function run(mutate?: (dir: string) => void, opts: { production?: boolean } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nr-content-'));
  tmps.push(dir);
  fs.cpSync(base, dir, { recursive: true });
  mutate?.(dir);
  return { dir, res: buildContent({ roots: [dir], root: dir, ...opts }) };
}
const edit = (dir: string, rel: string, fn: (s: string) => string) => {
  const p = path.join(dir, rel);
  fs.writeFileSync(p, fn(fs.readFileSync(p, 'utf8')));
};
const errs = (r: { res: { errors: string[] } }) => r.res.errors.join('\n');

describe('base fixture tree', () => {
  it('builds with no errors', () => {
    const r = run();
    expect(r.res.errors).toEqual([]);
    expect(r.res.bundle?.concepts.map((c) => c.id)).toEqual(['fx-a', 'fx-b']);
    expect(r.res.bundle?.hash).toMatch(/^[0-9a-f]{64}$/);
    expect(r.res.graph?.hash).toBe(r.res.bundle?.hash);
  });
  it('is deterministic', () => {
    expect(run().res.bundle?.hash).toBe(run().res.bundle?.hash);
  });
});

describe('frontmatter', () => {
  it('splits and keeps a date field as a string', () => {
    const r = splitFrontmatter('---\nverified: 2026-11-27\n---\n\nbody\n');
    expect(r.data).toEqual({ verified: '2026-11-27' });
    expect(r.body).toBe('\nbody\n');
    expect(r.bodyStartLine).toBe(4);
  });
  it('reports a file with no frontmatter', () => {
    expect(() => splitFrontmatter('just text')).toThrow(/frontmatter/);
  });
});

describe('schema errors name file path and field (CNT-01)', () => {
  it('concept with a bad field', () => {
    const r = run((d) => edit(d, 'concepts/fx-b.md', (s) => s.replace('difficulty: 1', 'difficulty: 9')));
    expect(errs(r)).toMatch(/concepts\/fx-b\.md: difficulty/);
  });
  it('concept with a commands field', () => {
    const r = run((d) => edit(d, 'concepts/fx-b.md', (s) => s.replace('tags:', 'commands: [x]\ntags:')));
    expect(errs(r)).toMatch(/concepts\/fx-b\.md: .*commands/);
  });
  it('card with a bad type', () => {
    const r = run((d) => edit(d, 'cards/fx-a.yaml', (s) => s.replace('type: recall', 'type: essay')));
    expect(errs(r)).toMatch(/cards\/fx-a\.yaml: .*type/);
  });
  it('lab with a pool fault with no solution', () => {
    const r = run((d) => edit(d, 'labs/fx-lab.yaml', (s) => s.replace(/ {4}solution:\n.*\n/, '')));
    expect(errs(r)).toMatch(/labs\/fx-lab\.yaml: .*solution/);
  });
  it('platform view with a bad platform', () => {
    const r = run((d) => edit(d, 'platforms/frr/fx-a.md', (s) => s.replace('platform: frr', 'platform: vyos')));
    expect(errs(r)).toMatch(/platforms\/frr\/fx-a\.md: platform/);
  });
  it('blueprint with no weight', () => {
    const r = run((d) => edit(d, 'blueprints/bp.yaml', (s) => s.replace('weight: 1, ', '')));
    expect(errs(r)).toMatch(/blueprints\/bp\.yaml: .*weight/);
  });
  it('domain list with a bad node type', () => {
    const r = run((d) => edit(d, 'domains.yaml', (s) => s.replace('router', 'toaster')));
    expect(errs(r)).toMatch(/domains\.yaml: .*default_node_type/);
  });
  it('invalid YAML', () => {
    const r = run((d) => edit(d, 'cards/fx-a.yaml', (s) => s + '\n  bad: [unclosed'));
    expect(errs(r)).toMatch(/cards\/fx-a\.yaml/);
  });
  it('a concept file with no frontmatter', () => {
    const r = run((d) => fs.writeFileSync(path.join(d, 'concepts/fx-b.md'), 'no frontmatter'));
    expect(errs(r)).toMatch(/concepts\/fx-b\.md: .*frontmatter/);
  });
});

describe('reference integrity (CNT-03, REF-04a)', () => {
  it('a concept domain that is not in domains.yaml fails', () => {
    const r = run((d) => edit(d, 'concepts/fx-b.md', (s) => s.replace('domain: routing', 'domain: nowhere')));
    expect(errs(r)).toMatch(/concepts\/fx-b\.md: domain "nowhere"/);
  });
  it('a card that names a missing concept fails', () => {
    const r = run((d) => edit(d, 'cards/fx-a.yaml', (s) => s.replace('concept: fx-a', 'concept: ghost')));
    expect(errs(r)).toMatch(/cards\/fx-a\.yaml: .*concept "ghost"/);
  });
  it('a lab that names a missing concept fails', () => {
    const r = run((d) => edit(d, 'labs/fx-lab.yaml', (s) => s.replace('concepts: [fx-a]', 'concepts: [fx-a, ghost]')));
    expect(errs(r)).toMatch(/labs\/fx-lab\.yaml: .*concept "ghost"/);
  });
  it('a platform view that names a missing concept fails', () => {
    const r = run((d) => edit(d, 'platforms/frr/fx-a.md', (s) => s.replace('concept: fx-a', 'concept: ghost')));
    expect(errs(r)).toMatch(/platforms\/frr\/fx-a\.md: .*concept "ghost"/);
  });
  it('a card ref with no matching key fails', () => {
    const r = run((d) => edit(d, 'cards/fx-a.yaml', (s) => s.replace('ref: ref-fx-a', 'ref: nope')));
    expect(errs(r)).toMatch(/cards\/fx-a\.yaml: .*ref "nope"/);
  });
  it('a card ref that matches a platform view key passes', () => {
    const r = run((d) => edit(d, 'cards/fx-a.yaml', (s) => s.replace('ref: ref-fx-a', 'ref: frr-fx-a')));
    expect(r.res.errors).toEqual([]);
  });
  it('a duplicate concept id fails', () => {
    const r = run((d) => edit(d, 'concepts/fx-b.md', (s) => s.replace('id: fx-b', 'id: fx-a')));
    expect(errs(r)).toMatch(/duplicate concept id "fx-a"/);
  });
});

describe('publish rules (CNT-05b)', () => {
  const published = (d: string, fn: (s: string) => string) => edit(d, 'concepts/fx-a.md', fn);
  it('no why_it_matters', () => {
    const r = run((d) => published(d, (s) => s.replace(/why_it_matters:.*\n/, '')));
    expect(errs(r)).toMatch(/concepts\/fx-a\.md: .*why_it_matters/);
  });
  for (const h of ['Use it', 'Break it', 'Fix it']) {
    it(`missing section ${h}`, () => {
      const r = run((d) => published(d, (s) => s.replace(`## ${h}`, '## Other')));
      expect(errs(r)).toMatch(new RegExp(`concepts/fx-a\\.md: .*section "${h}"`));
    });
  }
  it('no rubric', () => {
    const r = run((d) => published(d, (s) => s.replace(/rubric:\n.*\n.*\n/, '')));
    expect(errs(r)).toMatch(/concepts\/fx-a\.md: .*rubric/);
  });
  it('two cards', () => {
    const r = run((d) => edit(d, 'cards/fx-a.yaml', (s) => s.slice(0, s.lastIndexOf('- id: card-a-003'))));
    expect(errs(r)).toMatch(/concepts\/fx-a\.md: .*at least three cards/);
  });
  it('three recall cards only', () => {
    const r = run((d) => edit(d, 'cards/fx-a.yaml', (s) => s.replace('type: predict-output', 'type: recall')));
    expect(errs(r)).toMatch(/concepts\/fx-a\.md: .*predict-output or troubleshoot/);
  });
  it('a draft concept is not held to the rules', () => {
    expect(run().res.errors).toEqual([]);
  });
});

describe('fixture warning (CNT-04b)', () => {
  it('a production build over fixture files warns', () => {
    const r = run(undefined, { production: true });
    expect(r.res.warnings.join('\n')).toMatch(/fixture/i);
    expect(r.res.errors).toEqual([]);
  });
  it('a development build does not warn', () => {
    expect(run().res.warnings.join('\n')).not.toMatch(/fixture/i);
  });
});

describe('platform filtering (PLT-02b)', () => {
  const iosView = (d: string) => {
    fs.mkdirSync(path.join(d, 'platforms/ios'), { recursive: true });
    fs.writeFileSync(path.join(d, 'platforms/ios/fx-a.md'),
      fs.readFileSync(path.join(d, 'platforms/frr/fx-a.md'), 'utf8').replace('platform: frr', 'platform: ios').replace('frr-fx-a', 'ios-fx-a'));
  };
  it('an ios view validates and is absent from the bundle', () => {
    const r = run(iosView);
    expect(r.res.errors).toEqual([]);
    expect(r.res.bundle?.platform_views.map((v) => v.platform)).toEqual(['frr']);
  });
  it('an invalid ios view still fails', () => {
    const r = run((d) => { iosView(d); edit(d, 'platforms/ios/fx-a.md', (s) => s.replace('release:', 'relase:')); });
    expect(errs(r)).toMatch(/platforms\/ios\/fx-a\.md/);
  });
});

describe('dates', () => {
  it('a verified date stays a string in the bundle', () => {
    const v = run().res.bundle?.concepts[0]?.references[0]?.verified;
    expect(v).toBe('2026-11-27');
  });
});
