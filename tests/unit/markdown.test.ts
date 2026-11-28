import { describe, it, expect, afterEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { renderMarkdown } from '../../scripts/markdown.ts';
import { buildContent } from '../../scripts/build-content.ts';

const r = (md: string) => renderMarkdown(md, { file: 'x.md', startLine: 1 });

describe('Markdown subset (CNT-08)', () => {
  it('H2 and H3', () => {
    expect(r('## Use it\n\n### Detail').html).toBe('<h2>Use it</h2>\n<h3>Detail</h3>');
  });
  it('paragraphs, joining wrapped lines', () => {
    expect(r('one\ntwo\n\nthree').html).toBe('<p>one two</p>\n<p>three</p>');
  });
  it('unordered and ordered lists', () => {
    expect(r('- a\n- b').html).toBe('<ul>\n<li>a</li>\n<li>b</li>\n</ul>');
    expect(r('1. a\n2. b').html).toBe('<ol>\n<li>a</li>\n<li>b</li>\n</ol>');
  });
  it('emphasis and strong', () => {
    expect(r('*a* and **b** and _c_').html).toBe('<p><em>a</em> and <strong>b</strong> and <em>c</em></p>');
  });
  it('inline code, with markup inside left literal', () => {
    expect(r('run `ip *route* <x>`').html).toBe('<p>run <code>ip *route* &lt;x&gt;</code></p>');
  });
  it('fenced code with a language, escaped, and headings inside left alone', () => {
    expect(r('```text\n## no\na < b\n```').html).toBe('<pre><code class="language-text">## no\na &lt; b</code></pre>');
  });
  it('https links open in a new tab with noopener noreferrer', () => {
    expect(r('[doc](https://example.com/a?b=1&c=2)').html)
      .toBe('<p><a href="https://example.com/a?b=1&amp;c=2" target="_blank" rel="noopener noreferrer">doc</a></p>');
  });
  it('a non-https link stays as text', () => {
    const out = r('[x](http://example.com) and [y](javascript:alert(1))').html;
    expect(out).not.toContain('<a ');
    expect(out).toContain('[x](http://example.com)');
  });
});

describe('raw HTML (CNT-08)', () => {
  it('renders a script tag as text and warns with file and line', () => {
    const res = renderMarkdown('fine\n\nbad <script>alert(1)</script> here', { file: 'concepts/x.md', startLine: 10 });
    expect(res.html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(res.html).not.toContain('<script>');
    expect(res.warnings).toEqual(['concepts/x.md:12: raw HTML escaped']);
  });
  it('does not warn about angle brackets in code', () => {
    expect(r('`<b>`\n\n```\n<div>\n```').warnings).toEqual([]);
  });
});

describe('section list (CNT-05b)', () => {
  it('reports H2 titles, not H3 or code lines', () => {
    expect(r('## A\n\n### B\n\n```\n## C\n```\n\n## D').h2).toEqual(['A', 'D']);
  });
  describe('the publish rule uses the renderer list', () => {
    const base = path.resolve(import.meta.dirname, '../fixtures/content-bad/base');
    let dir = '';
    afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));
    it('a "## Use it" inside a fence does not satisfy the rule', () => {
      dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nr-md-'));
      fs.cpSync(base, dir, { recursive: true });
      const p = path.join(dir, 'concepts/fx-a.md');
      fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace('## Use it\n\nFixture body.', '```\n## Use it\n```'));
      const res = buildContent({ roots: [dir], root: dir });
      expect(res.errors.join('\n')).toMatch(/no section "Use it"/);
    });
    it('the bundle carries rendered HTML and warnings reach the build', () => {
      dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nr-md-'));
      fs.cpSync(base, dir, { recursive: true });
      const p = path.join(dir, 'concepts/fx-b.md');
      fs.writeFileSync(p, fs.readFileSync(p, 'utf8') + '\n<script>x</script>\n');
      const res = buildContent({ roots: [dir], root: dir });
      expect(res.errors).toEqual([]);
      expect(res.bundle?.concepts[1]?.body_html).toContain('<h2>Use it</h2>');
      expect(res.warnings.join('\n')).toMatch(/concepts\/fx-b\.md:\d+: raw HTML escaped/);
    });
  });
});
