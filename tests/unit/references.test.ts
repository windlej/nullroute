import { describe, it, expect, afterEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ReferenceSchema } from '../../src/core/schema/index.ts';
import { buildContent } from '../../scripts/build-content.ts';

const ref = {
  key: 'rfc1122-gw', type: 'rfc', id: 1122, title: 'Requirements for Internet Hosts',
  url: 'https://www.rfc-editor.org/rfc/rfc1122#section-3.3.1', role: 'primary', verified: '2026-11-27',
};
const bad = (over: Record<string, unknown>) => ReferenceSchema.safeParse({ ...ref, ...over });

describe('reference schema rules (REF-01b, REF-01c)', () => {
  it('accepts the three RFC URL endings', () => {
    for (const url of ['https://www.rfc-editor.org/rfc/rfc1122', 'https://www.rfc-editor.org/rfc/rfc1122#section-3', 'https://www.rfc-editor.org/rfc/rfc1122.html']) {
      expect(bad({ url }).success).toBe(true);
    }
  });
  it('rejects an http URL', () => {
    expect(bad({ url: 'http://www.rfc-editor.org/rfc/rfc1122' }).success).toBe(false);
    expect(bad({ type: 'man', url: 'http://man7.org/x' }).success).toBe(false);
  });
  it('rejects an RFC entry whose id is missing from its URL', () => {
    expect(bad({ id: 826 }).success).toBe(false);
  });
  it('rejects RFC 1 pointing at rfc1122', () => {
    expect(bad({ id: 1 }).success).toBe(false);
  });
  it('rejects an unknown role', () => {
    expect(bad({ role: 'secondary' }).success).toBe(false);
  });
  it('accepts a placeholder flag and obsoleted_by on an rfc', () => {
    expect(bad({ placeholder: true, obsoleted_by: 9999 }).success).toBe(true);
  });
});

describe('reference rules in the build (REF-01d, REF-02, REF-07)', () => {
  const base = path.resolve(import.meta.dirname, '../fixtures/content-bad/base');
  const tmps: string[] = [];
  afterEach(() => { while (tmps.length) fs.rmSync(tmps.pop()!, { recursive: true, force: true }); });
  const run = (fn: (dir: string) => void) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nr-ref-'));
    tmps.push(dir);
    fs.cpSync(base, dir, { recursive: true });
    fn(dir);
    return buildContent({ roots: [dir], root: dir });
  };
  const edit = (dir: string, rel: string, fn: (s: string) => string) => {
    const p = path.join(dir, rel);
    fs.writeFileSync(p, fn(fs.readFileSync(p, 'utf8')));
  };
  it('a duplicate key across a concept and its platform view fails', () => {
    const r = run((d) => edit(d, 'platforms/frr/fx-a.md', (s) => s.replace('key: frr-fx-a', 'key: ref-fx-a')));
    expect(r.errors.join('\n')).toMatch(/platforms\/frr\/fx-a\.md: reference key "ref-fx-a" repeats/);
  });
  it('a duplicate key within a concept fails', () => {
    const r = run((d) => edit(d, 'concepts/fx-b.md', (s) => s.replace('open_questions:', "  - key: ref-fx-b\n    type: other\n    title: Again\n    url: 'https://example.com/b2'\n    placeholder: true\n    role: further\n    verified: 2026-11-27\nopen_questions:")));
    expect(r.errors.join('\n')).toMatch(/concepts\/fx-b\.md: reference key "ref-fx-b" repeats/);
  });
  it('a published concept with no primary reference fails', () => {
    const r = run((d) => edit(d, 'concepts/fx-a.md', (s) => s.replace('role: primary', 'role: reference')));
    expect(r.errors.join('\n')).toMatch(/concepts\/fx-a\.md: published concept has no primary reference/);
  });
  it('a draft concept with no primary reference passes', () => {
    const r = run((d) => edit(d, 'concepts/fx-b.md', (s) => s.replace('role: primary', 'role: reference')));
    expect(r.errors).toEqual([]);
  });
  it('an obsoleted primary RFC warns and the build passes', () => {
    const r = run((d) => edit(d, 'concepts/fx-a.md', (s) => s.replace(/ {2}- key: ref-fx-a[\s\S]*?verified: 2026-11-27\n/,
      "  - key: ref-fx-a\n    type: rfc\n    id: 1122\n    obsoleted_by: 9999\n    title: Placeholder RFC\n    url: 'https://example.com/rfc/rfc1122'\n    placeholder: true\n    role: primary\n    verified: 2026-11-27\n")));
    expect(r.errors).toEqual([]);
    expect(r.warnings.join('\n')).toMatch(/concepts\/fx-a\.md: primary reference "ref-fx-a" is obsoleted by RFC 9999/);
  });
});
