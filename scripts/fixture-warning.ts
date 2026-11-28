// Production builds warn when a fixture file is bundled (CNT-04b).
export interface FixtureCandidate { file: string; fixture: boolean }

export function fixtureWarning(files: FixtureCandidate[]): string[] {
  const hit = files.filter((f) => f.fixture).map((f) => f.file);
  if (hit.length === 0) return [];
  return [`warning: production build bundles ${hit.length} fixture file${hit.length === 1 ? '' : 's'} (fixture: true or under fixtures/): ${hit.join(', ')}`];
}
