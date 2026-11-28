// Content build: parse, validate, and emit content.json and graph.json (CNT-01 to CNT-05, PLT-02b).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import type { ZodType } from 'zod';
import {
  ConceptSchema, PlatformViewSchema, CardSchema, LabSchema, DomainListSchema, BlueprintSchema,
  type Bundle, type Graph, type Card, type Concept, type PlatformView, type Lab,
} from '../src/core/schema/index.ts';
import { splitFrontmatter } from './frontmatter.ts';
import { renderMarkdown } from './markdown.ts';
import { validateContent, contentWarnings, isShipped, type ContentSet, type Loaded, type ConceptFile, type ViewFile } from './validate-content.ts';
import { computeLayout } from './layout.ts';
import { fixtureWarning } from './fixture-warning.ts';

const here = path.dirname(fileURLToPath(import.meta.url));

export interface BuildOptions { roots: string[]; root?: string; production?: boolean }
export interface BuildResult { errors: string[]; warnings: string[]; bundle?: Bundle; graph?: Graph }

function list(dir: string, ext: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((n) => n.endsWith(ext)).sort().map((n) => path.join(dir, n));
}

export function buildContent(opts: BuildOptions): BuildResult {
  const base = opts.root ?? path.resolve(here, '..');
  const rel = (f: string) => path.relative(base, f).split(path.sep).join('/');
  const errors: string[] = [];
  const set: ContentSet = { domains: [], concepts: [], views: [], cards: [], labs: [] };
  const fixtureFiles: { file: string; fixture: boolean }[] = [];
  const renderWarnings: string[] = [];
  const html = new Map<string, string>();
  const render = (file: string, s: { body: string; bodyStartLine: number }) => {
    const r = renderMarkdown(s.body, { file: rel(file), startLine: s.bodyStartLine });
    renderWarnings.push(...r.warnings);
    html.set(rel(file), r.html);
    return r.h2;
  };

  const check = <T>(file: string, schema: ZodType<T>, raw: unknown): T | undefined => {
    const r = schema.safeParse(raw);
    if (r.success) return r.data;
    for (const i of r.error.issues) errors.push(`${rel(file)}: ${i.path.join('.') || '(file)'}: ${i.message}`);
    return undefined;
  };
  const readYaml = (file: string): unknown => {
    try { return parse(fs.readFileSync(file, 'utf8')); } catch (e) { errors.push(`${rel(file)}: ${(e as Error).message.split('\n')[0]}`); return undefined; }
  };
  const readMd = (file: string) => {
    try { return splitFrontmatter(fs.readFileSync(file, 'utf8')); } catch (e) { errors.push(`${rel(file)}: ${(e as Error).message.split('\n')[0]}`); return undefined; }
  };
  const mark = (file: string, data: unknown, rootDir: string) => {
    const isFx = path.basename(rootDir) === 'fixtures' || (data as { fixture?: boolean } | undefined)?.fixture === true;
    fixtureFiles.push({ file: rel(file), fixture: isFx });
  };

  for (const rootDir of opts.roots) {
    for (const f of list(rootDir, '.yaml').filter((x) => path.basename(x) === 'domains.yaml')) {
      const raw = readYaml(f);
      const d = raw === undefined ? undefined : check(f, DomainListSchema, raw);
      if (d) { set.domains.push({ file: rel(f), data: d }); mark(f, d, rootDir); }
    }
    for (const f of list(path.join(rootDir, 'concepts'), '.md')) {
      const s = readMd(f);
      if (!s) continue;
      const d = check(f, ConceptSchema, s.data);
      if (d) { set.concepts.push({ file: rel(f), data: d, body: s.body, bodyStartLine: s.bodyStartLine, sections: render(f, s) }); mark(f, d, rootDir); }
    }
    const platDir = path.join(rootDir, 'platforms');
    if (fs.existsSync(platDir)) {
      for (const p of fs.readdirSync(platDir).sort()) {
        for (const f of list(path.join(platDir, p), '.md')) {
          const s = readMd(f);
          if (!s) continue;
          const d = check(f, PlatformViewSchema, s.data);
          if (d) { set.views.push({ file: rel(f), data: d, body: s.body, bodyStartLine: s.bodyStartLine, sections: render(f, s) }); mark(f, d, rootDir); }
        }
      }
    }
    for (const f of list(path.join(rootDir, 'cards'), '.yaml')) {
      const raw = readYaml(f);
      if (raw === undefined) continue;
      if (!Array.isArray(raw)) { errors.push(`${rel(f)}: (file): a card file is a list of cards`); continue; }
      raw.forEach((item, i) => {
        const d = check(f, CardSchema, item);
        if (d) { set.cards.push({ file: rel(f), data: d }); mark(f, { fixture: (item as { fixture?: boolean }).fixture }, rootDir); void i; }
      });
    }
    for (const f of list(path.join(rootDir, 'labs'), '.yaml')) {
      const raw = readYaml(f);
      const d = raw === undefined ? undefined : check(f, LabSchema, raw);
      if (d) { set.labs.push({ file: rel(f), data: d }); mark(f, d, rootDir); }
    }
    for (const f of list(path.join(rootDir, 'blueprints'), '.yaml')) {
      const raw = readYaml(f);
      if (raw !== undefined) check(f, BlueprintSchema, raw);
    }
  }

  errors.push(...validateContent(set));
  const warnings = [...renderWarnings, ...contentWarnings(set), ...(opts.production ? fixtureWarning(dedupe(fixtureFiles)) : [])];
  if (errors.length) return { errors, warnings };

  const bundle = emitBundle(set, html);
  return { errors, warnings, bundle, graph: emitGraph(set, bundle.hash) };
}

function dedupe(files: { file: string; fixture: boolean }[]) {
  const m = new Map<string, boolean>();
  for (const f of files) m.set(f.file, (m.get(f.file) ?? false) || f.fixture);
  return [...m].map(([file, fixture]) => ({ file, fixture }));
}

const byId = <T>(get: (x: T) => string) => (a: T, b: T) => get(a).localeCompare(get(b));

function emitBundle(set: ContentSet, html: Map<string, string>): Bundle {
  const concepts = set.concepts.map((c: ConceptFile) => ({ ...c.data, body_html: html.get(c.file) ?? '', sections: c.sections })).sort(byId((c) => c.id));
  const platform_views = set.views.filter((v: ViewFile) => isShipped(v.data.platform))
    .map((v) => ({ ...v.data, body_html: html.get(v.file) ?? '', sections: v.sections }))
    .sort(byId((v: PlatformView & { sections: string[] }) => `${v.concept}/${v.platform}`));
  const cards: Card[] = set.cards.map((k) => k.data).filter((k) => k.platform === 'any' || isShipped(k.platform)).sort(byId((k: Card) => k.id));
  const labs: Lab[] = set.labs.map((l) => l.data).sort(byId((l: Lab) => l.id));
  const domains = set.domains.flatMap((d) => d.data.domains);
  const has_fixtures = [...set.concepts.map((c) => c.data.fixture), ...cards.map((k) => k.fixture), ...labs.map((l) => l.fixture)].some(Boolean);
  const body = { schemaVersion: 1 as const, has_fixtures, domains, concepts, platform_views, cards, labs };
  const hash = crypto.createHash('sha256').update(JSON.stringify(body)).digest('hex');
  return { ...body, hash };
}

function emitGraph(set: ContentSet, hash: string): Graph {
  const domainOf = new Map(set.domains.flatMap((d) => d.data.domains).map((d) => [d.id, d]));
  const ids = new Set(set.concepts.map((c) => c.data.id));
  const concepts: Concept[] = set.concepts.map((c) => c.data).sort(byId((c: Concept) => c.id));
  const links = concepts.flatMap((c) => c.prerequisites.filter((p) => ids.has(p)).map((p) => ({ from: p, to: c.id })));
  const layout = computeLayout({
    domains: [...domainOf.keys()],
    nodes: concepts.map((c) => ({ id: c.id, domain: c.domain, stage: c.stage })),
    links,
  });
  const pos = new Map(layout.nodes.map((n) => [n.id, n]));
  const nodes = concepts.map((c) => {
    const p = pos.get(c.id)!;
    return { id: c.id, domain: c.domain, stage: c.stage, node_type: domainOf.get(c.domain)!.default_node_type, x: p.x, y: p.y, z: p.z };
  });
  return { schemaVersion: 1, hash, domains: layout.domains, nodes, links };
}

export function writeOutputs(res: BuildResult, outDir: string): void {
  if (!res.bundle || !res.graph) return;
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'content.json'), JSON.stringify(res.bundle));
  fs.writeFileSync(path.join(outDir, 'graph.json'), JSON.stringify(res.graph));
}

export type { Loaded };

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const repo = path.resolve(here, '..');
  const res = buildContent({ roots: [path.join(repo, 'content'), path.join(repo, 'fixtures')], production: process.argv.includes('--production') });
  for (const w of res.warnings) console.warn(w);
  if (res.errors.length) { console.error(res.errors.join('\n')); process.exit(1); }
  writeOutputs(res, path.join(repo, 'public'));
  console.log(`content: ${res.bundle!.concepts.length} concepts, ${res.bundle!.cards.length} cards, ${res.bundle!.labs.length} labs, hash ${res.bundle!.hash.slice(0, 12)}`);
}
