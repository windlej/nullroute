// Cross-file content checks. Schema checks run at load time in build-content.ts.
import type { Concept, Card, Lab, PlatformView, DomainList } from '../src/core/schema/index.ts';
import { ShippedPlatform } from '../src/core/schema/index.ts';
import { checkDag } from '../src/core/graph/dag.ts';

export interface Loaded<T> { file: string; data: T }
export interface ConceptFile extends Loaded<Concept> { body: string; bodyStartLine: number; sections: string[] }
export interface ViewFile extends Loaded<PlatformView> { body: string; bodyStartLine: number; sections: string[] }

export interface ContentSet {
  domains: Loaded<DomainList>[];
  concepts: ConceptFile[];
  views: ViewFile[];
  cards: Loaded<Card>[];
  labs: Loaded<Lab>[];
}

export function validateContent(set: ContentSet): string[] {
  const errors: string[] = [];
  const domainIds = new Set(set.domains.flatMap((d) => d.data.domains.map((x) => x.id)));
  const conceptIds = new Map<string, ConceptFile>();

  for (const c of set.concepts) {
    if (conceptIds.has(c.data.id)) errors.push(`${c.file}: duplicate concept id "${c.data.id}" (also in ${conceptIds.get(c.data.id)!.file})`);
    else conceptIds.set(c.data.id, c);
    if (!domainIds.has(c.data.domain)) errors.push(`${c.file}: domain "${c.data.domain}" is not in domains.yaml`);
  }

  const seenCards = new Set<string>();
  for (const k of set.cards) {
    if (seenCards.has(k.data.id)) errors.push(`${k.file}: duplicate card id "${k.data.id}"`);
    seenCards.add(k.data.id);
    if (!conceptIds.has(k.data.concept)) errors.push(`${k.file}: card ${k.data.id} names concept "${k.data.concept}", which does not exist`);
  }
  for (const l of set.labs) {
    for (const c of l.data.concepts) {
      if (!conceptIds.has(c)) errors.push(`${l.file}: lab ${l.data.id} names concept "${c}", which does not exist`);
    }
  }
  for (const v of set.views) {
    if (!conceptIds.has(v.data.concept)) errors.push(`${v.file}: platform view names concept "${v.data.concept}", which does not exist`);
  }

  // Prerequisites: missing IDs and cycles (CNT-02a, CNT-02b).
  const dag = checkDag(set.concepts.map((c) => ({ id: c.data.id, prerequisites: c.data.prerequisites })));
  for (const m of dag.missing) errors.push(`${conceptIds.get(m.id)?.file ?? m.id}: prerequisite "${m.prerequisite}" does not exist`);
  for (const cyc of dag.cycles) errors.push(`${conceptIds.get(cyc[0]!)?.file ?? cyc[0]}: prerequisite cycle: ${cyc.join(' -> ')}`);

  // Card ref must match a key in the concept or its platform views (REF-04a).
  for (const k of set.cards) {
    if (!k.data.ref || !conceptIds.has(k.data.concept)) continue;
    const keys = new Set(conceptIds.get(k.data.concept)!.data.references.map((r) => r.key));
    for (const v of set.views.filter((x) => x.data.concept === k.data.concept)) for (const r of v.data.references) keys.add(r.key);
    if (!keys.has(k.data.ref)) errors.push(`${k.file}: card ${k.data.id} ref "${k.data.ref}" matches no reference key in concept "${k.data.concept}" or its platform views`);
  }

  // Reference keys are unique within a concept and its platform views (REF-01d).
  for (const c of set.concepts) {
    const seen = new Set<string>();
    const scan = (file: string, refs: { key: string }[]) => {
      for (const r of refs) {
        if (seen.has(r.key)) errors.push(`${file}: reference key "${r.key}" repeats within concept "${c.data.id}" and its platform views`);
        seen.add(r.key);
      }
    };
    scan(c.file, c.data.references);
    for (const v of set.views.filter((x) => x.data.concept === c.data.id)) scan(v.file, v.data.references);
  }

  // Publish rules (CNT-05b).
  for (const c of set.concepts) {
    if (c.data.status !== 'published') continue;
    if (!c.data.why_it_matters?.trim()) errors.push(`${c.file}: published concept has no why_it_matters`);
    for (const s of ['Use it', 'Break it', 'Fix it']) {
      if (!c.sections.includes(s)) errors.push(`${c.file}: published concept has no section "${s}"`);
    }
    if (!c.data.references.some((r) => r.role === 'primary')) errors.push(`${c.file}: published concept has no primary reference (REF-02)`);
    if (!c.data.rubric || c.data.rubric.key_points.length === 0) errors.push(`${c.file}: published concept has no rubric`);
    const cards = set.cards.filter((k) => k.data.concept === c.data.id);
    if (cards.length < 3) errors.push(`${c.file}: published concept needs at least three cards, has ${cards.length}`);
    if (!cards.some((k) => k.data.type === 'predict-output' || k.data.type === 'troubleshoot')) {
      errors.push(`${c.file}: published concept needs at least one predict-output or troubleshoot card`);
    }
  }
  return errors;
}

/** Warnings that never fail the build. */
export function contentWarnings(set: ContentSet): string[] {
  const out: string[] = [];
  const check = (file: string, refs: { key: string; role: string; obsoleted_by?: number }[]) => {
    for (const r of refs) {
      if (r.role === 'primary' && r.obsoleted_by !== undefined) out.push(`${file}: primary reference "${r.key}" is obsoleted by RFC ${r.obsoleted_by}`);
    }
  };
  for (const c of set.concepts) check(c.file, c.data.references);
  for (const v of set.views) check(v.file, v.data.references);
  for (const l of set.labs) check(l.file, l.data.references);
  return out;
}

export function isShipped(platform: string): boolean {
  return ShippedPlatform.safeParse(platform).success;
}
