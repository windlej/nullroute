// DEV-01: the dev:demo fixture produces every health state and at least one outage (T68).
import 'fake-indexeddb/auto';
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { openDb } from '../../src/data/db.ts';
import { buildDemoExport, seedDemo, DEMO_DB_NAME } from '../../src/data/demo.ts';
import demo from '../../fixtures/progress/demo.json' with { type: 'json' };
import { conceptMastery } from '../../src/core/scoring/mastery.ts';
import { computeHealth } from '../../src/core/scoring/health.ts';
import { updateOutages } from '../../src/core/scoring/outages.ts';
import type { Bundle } from '../../src/core/schema/index.ts';

const bundle = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../../public/content.json'), 'utf8')) as Bundle;
const NOW = Date.parse('2026-11-28T12:00:00Z');

describe('demo progress fixture (DEV-01)', () => {
  it('is marked fixture and uses a separate database name', () => {
    expect(demo.fixture).toBe(true);
    expect(DEMO_DB_NAME).toBe('nullroute-demo');
  });

  it('builds a valid progress export with times relative to load time', () => {
    const exp = buildDemoExport(demo, NOW, 'hash');
    const later = buildDemoExport(demo, NOW + 86_400_000, 'hash');
    const c0 = exp.tables.cards[0] as { lastReview: number };
    const c1 = later.tables.cards[0] as { lastReview: number };
    expect(c1.lastReview - c0.lastReview).toBe(86_400_000);
  });

  it('seeds an empty database once and leaves a seeded one alone', async () => {
    const db = openDb('nullroute-demo-test');
    expect(await seedDemo(db, NOW, 'hash')).toBe(true);
    expect(await db.cards.count()).toBeGreaterThan(0);
    expect(await seedDemo(db, NOW, 'hash')).toBe(false);
    db.close();
  });

  it('yields all five health states and at least one outage', async () => {
    const db = openDb('nullroute-demo-states');
    await seedDemo(db, NOW, 'hash');
    const stored = Object.fromEntries((await db.cards.toArray()).map((c) => [c.cardId, c]));
    const labRuns = await db.labRuns.toArray();
    const labConcepts = Object.fromEntries(bundle.labs.map((l) => [l.id, l.concepts]));
    const per = await Promise.all(bundle.concepts.map(async (c) => {
      const cards = bundle.cards.filter((k) => k.concept === c.id)
        .map((k) => ({ platform: k.platform, suspended: false, state: stored[k.id] ?? null }));
      const tb = (await db.teachbacks.where('conceptId').equals(c.id).toArray()).sort((a, b) => b.timestamp - a.timestamp)[0];
      const m = conceptMastery({ conceptId: c.id, cards, labRuns, labConcepts, teachback: tb ? { score: tb.score, timestamp: tb.timestamp } : null, hasRubric: true },
        { now: NOW, enabledPlatforms: ['linux', 'frr'] });
      const seen = cards.some((k) => k.state?.lastReview) || tb !== undefined
        || labRuns.some((r) => r.finishedAt !== null && (labConcepts[r.labId] ?? []).includes(c.id));
      return { id: c.id, prerequisites: c.prerequisites, M: m.M, Rseen: m.Rseen, seen };
    }));
    const h = computeHealth(per);
    expect(new Set(Object.values(h.nodes))).toEqual(new Set(['healthy', 'aging', 'down', 'locked', 'unseen']));
    const ever = ((await db.settings.get('everHealthy'))?.value ?? {}) as Record<string, boolean>;
    const changes = updateOutages({
      deps: Object.fromEntries(bundle.concepts.map((c) => [c.id, c.prerequisites])),
      links: h.links.map((l) => ({ from: l.from, to: l.to, H: l.H })),
      nodes: per.map((p) => ({ id: p.id, M: p.M, everHealthy: !!ever[p.id] })),
    }, []);
    expect(changes.raised.length).toBeGreaterThan(0);
    db.close();
  });
});
