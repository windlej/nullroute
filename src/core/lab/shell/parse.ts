import { tokenize } from './tokenize.ts';

export interface Redirect { op: '>' | '>>'; target: string }
export interface SimpleCommand { argv: string[]; redirects: Redirect[] }
export interface Pipeline { type: 'pipeline'; commands: SimpleCommand[] }

/** Parses a line into a pipeline of simple commands with redirects. No scripting (labs.md out of scope). */
export function parseLine(line: string): Pipeline {
  const tokens = tokenize(line);
  const commands: SimpleCommand[] = [];
  let cur: SimpleCommand = { argv: [], redirects: [] };
  const syntax = (near: string) => new Error(`syntax error near unexpected token \`${near}'`);
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i]!;
    if (t.type === 'word') { cur.argv.push(t.value); continue; }
    if (t.value === '|') {
      if (cur.argv.length === 0) throw syntax('|');
      commands.push(cur);
      cur = { argv: [], redirects: [] };
      if (i === tokens.length - 1) throw syntax('newline');
      continue;
    }
    const target = tokens[i + 1];
    if (!target || target.type !== 'word') throw syntax(target ? target.value : 'newline');
    cur.redirects.push({ op: t.value, target: target.value });
    i++;
  }
  if (cur.argv.length > 0 || cur.redirects.length > 0) commands.push(cur);
  return { type: 'pipeline', commands };
}
