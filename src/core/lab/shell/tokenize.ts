export type Token = { type: 'word'; value: string } | { type: 'op'; value: '|' | '>' | '>>' };

/** Splits a shell line into words and the operators `|`, `>`, and `>>`. Single and double quotes group words. */
export function tokenize(line: string): Token[] {
  const out: Token[] = [];
  let i = 0;
  let cur = '';
  let inWord = false;
  const flush = () => { if (inWord) { out.push({ type: 'word', value: cur }); cur = ''; inWord = false; } };
  while (i < line.length) {
    const c = line[i]!;
    if (c === ' ' || c === '\t') { flush(); i++; continue; }
    if (c === '|') { flush(); out.push({ type: 'op', value: '|' }); i++; continue; }
    if (c === '>') {
      flush();
      if (line[i + 1] === '>') { out.push({ type: 'op', value: '>>' }); i += 2; } else { out.push({ type: 'op', value: '>' }); i++; }
      continue;
    }
    if (c === "'" || c === '"') {
      const end = line.indexOf(c, i + 1);
      if (end < 0) throw new Error(`unexpected EOF while looking for matching \`${c}'`);
      cur += line.slice(i + 1, end);
      inWord = true;
      i = end + 1;
      continue;
    }
    cur += c;
    inWord = true;
    i++;
  }
  flush();
  return out;
}
