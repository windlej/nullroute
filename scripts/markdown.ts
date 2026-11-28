// Hand-written Markdown subset renderer (CL-041). H2, H3, paragraphs, lists, emphasis,
// inline code, fenced code, https links. Raw HTML is escaped and reported.

export interface RenderResult { html: string; h2: string[]; warnings: string[] }
export interface RenderOptions { file: string; startLine: number }

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function inline(text: string): string {
  // Code spans first, so their contents stay literal.
  const parts = text.split(/(`[^`]+`)/);
  return parts.map((part, i) => {
    if (i % 2 === 1) return `<code>${esc(part.slice(1, -1))}</code>`;
    let s = esc(part);
    s = s.replace(/\[([^\]]+)\]\((https:\/\/[^\s)]+)\)/g, (_m, label: string, url: string) =>
      `<a href="${url}" target="_blank" rel="noopener noreferrer">${label}</a>`);
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/(^|[^*\w])\*([^*\s][^*]*)\*(?!\*)/g, '$1<em>$2</em>');
    s = s.replace(/(^|[^\w])_([^_\s][^_]*)_(?!\w)/g, '$1<em>$2</em>');
    return s;
  }).join('');
}

const RAW_HTML = /<\/?[a-zA-Z][^>]*>/;

export function renderMarkdown(md: string, opts: RenderOptions): RenderResult {
  const lines = md.split('\n');
  const out: string[] = [];
  const h2: string[] = [];
  const warnings: string[] = [];
  let i = 0;

  const warnHtml = (text: string, idx: number) => {
    const noCode = text.replace(/`[^`]+`/g, '');
    if (RAW_HTML.test(noCode)) warnings.push(`${opts.file}:${opts.startLine + idx}: raw HTML escaped`);
  };

  while (i < lines.length) {
    const line = lines[i]!;
    if (line.trim() === '') { i++; continue; }

    const fence = /^\s*```(\S*)\s*$/.exec(line);
    if (fence) {
      const body: string[] = [];
      i++;
      while (i < lines.length && !/^\s*```\s*$/.test(lines[i]!)) body.push(lines[i++]!);
      i++; // closing fence
      const cls = fence[1] ? ` class="language-${esc(fence[1])}"` : '';
      out.push(`<pre><code${cls}>${esc(body.join('\n'))}</code></pre>`);
      continue;
    }

    const h = /^(##|###)\s+(.+?)\s*#*\s*$/.exec(line);
    if (h) {
      warnHtml(h[2]!, i);
      const level = h[1]!.length;
      if (level === 2) h2.push(h[2]!);
      out.push(`<h${level}>${inline(h[2]!)}</h${level}>`);
      i++;
      continue;
    }

    const ul = /^\s*[-*]\s+(.*)$/.exec(line);
    const ol = /^\s*\d+\.\s+(.*)$/.exec(line);
    if (ul || ol) {
      const tag = ul ? 'ul' : 'ol';
      const re = ul ? /^\s*[-*]\s+(.*)$/ : /^\s*\d+\.\s+(.*)$/;
      const items: string[] = [];
      while (i < lines.length && re.test(lines[i]!)) {
        let text = re.exec(lines[i]!)![1]!;
        warnHtml(text, i);
        i++;
        while (i < lines.length && /^\s{2,}\S/.test(lines[i]!) && !re.test(lines[i]!)) {
          warnHtml(lines[i]!, i);
          text += ' ' + lines[i++]!.trim();
        }
        items.push(`<li>${inline(text)}</li>`);
      }
      out.push(`<${tag}>\n${items.join('\n')}\n</${tag}>`);
      continue;
    }

    const para: string[] = [];
    while (i < lines.length && lines[i]!.trim() !== '' && !/^\s*```/.test(lines[i]!) && !/^(##|###)\s/.test(lines[i]!) && !/^\s*([-*]|\d+\.)\s+/.test(lines[i]!)) {
      warnHtml(lines[i]!, i);
      para.push(lines[i]!.trim());
      i++;
    }
    out.push(`<p>${inline(para.join(' '))}</p>`);
  }
  return { html: out.join('\n'), h2, warnings };
}
