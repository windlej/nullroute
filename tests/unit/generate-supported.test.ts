import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { buildSupported, renderMarkdown, checkSupported } from '../../scripts/generate-supported.ts';
import { TIER1 } from '../../src/core/lab/drivers/linux/help.ts';

const root = path.resolve(import.meta.dirname, '../..');
const pins = fs.readFileSync(path.join(root, 'docs/pinned-versions.yaml'), 'utf8');

describe('generate-supported (LAB-14, LAB-02)', () => {
  const data = buildSupported(pins);
  const md = renderMarkdown(data);

  it('lists every Linux tier 1 command', () => {
    for (const c of TIER1) expect(md).toContain(c.usage);
    expect(data.linux.length).toBe(TIER1.length);
  });

  it('lists simulated FRR commands and omits unsimulated ones', () => {
    expect(md).toContain('show ip route');
    expect(md).toContain('configure terminal');
    expect(md).not.toContain('show ip ospf neighbor');
  });

  it('copies the three versions from the yaml without inventing any', () => {
    expect(data.versions).toEqual({
      iproute2: 'PLACEHOLDER-iproute2-version',
      iputils: 'PLACEHOLDER-iputils-version',
      frr: 'PLACEHOLDER-frr-version',
    });
    expect(md).toContain('PLACEHOLDER-frr-version');
  });

  it('is marked unverified while the yaml is a stub', () => {
    expect(md).toContain('status: unverified');
    expect(data.status).toBe('unverified');
  });

  it('check passes on the committed files and fails when one entry is removed', () => {
    expect(checkSupported(root).ok).toBe(true);
    const mutated = md.split('\n').filter((l) => !l.includes('ip route')).join('\n');
    expect(checkSupported(root, { markdown: mutated }).ok).toBe(false);
  });

  it('rejects a yaml missing a version', () => {
    expect(() => buildSupported('status: verified\npackages:\n  iproute2: "1"\n')).toThrow(/iputils/);
  });
});
