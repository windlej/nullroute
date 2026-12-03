# Status

Phase: 3 complete. Group G done (T66, T67). Group H (design pass, CL-077) done: T68 to T75. Slice build complete except T56a and U02 (yours).
Last gate approved: Phase 3 (tasks check and CL-039 to CL-054, on your instruction to proceed with the recommended options)
Current task: none. Group I slices I1 to I3 done (T76 to T90), CL-085 applied. Waiting for your approval of CL-078. Next in group I: I4 (network-aware review, forecast band) needs its CL row; I0 (T42, T61) before I5 and I6.
Done in loop run: Groups A to F except blocked. F: T18, T19, T20, T21, T54a, T54b, T54c
Loop notes: Provisional CL-058, 060, 062 to 065, 067, 068, 070, 071, 076. Auto CL-057, 059, 061, 066. Applied as Draft CL-072. Draft CL-073 to CL-075. Unverified golden files: none.
Open questions: README.md still lists a `plans/` folder that CL-033 removed. specs/risks.md questions 1 and 3 (not blocking the slice). From the Phase 1 critique, not yet raised as changes: scoring.md's dashboard lists active outages, lab completion, the R, L, and T contribution, and per-platform coverage with no requirement; the teach-back re-queue ladder in scoring.md has no requirement ID; constitution rule 6 (no accounts) has no requirement. From Phase 2: content-schema.md defines no plan template schema, though CNT-01 and the repo layout name plan templates.
Open changes: CL-001 (yours to apply; adds the per-concept node_type override), CL-078 (draft). CL-080 to CL-085 applied (CL-084 with option a).
Unverified files: tests/golden/linux/*.txt, tests/golden/frr/*.txt, src/core/lab/drivers/frr/tree-data/*.ts, src/core/lab/drivers/frr/messages.ts, docs/pinned-versions.yaml (stub), docs/supported-commands.md and public/supported.json (generated, unverified while the yaml is the stub)
Group H: `npm run dev:demo` loads fixtures/progress/demo.json into IndexedDB `nullroute-demo`. Design screenshots in test-results/design/ (git-ignored). Known gaps: Static has no grain overlay; the Grid table header PREREQUISITES wraps mid-word at 1440 px.
CI fix (2026-11-28, no task): 4 suites failed in CI with ENOENT on public/content.json and public/graph.json (git-ignored build outputs). Added `pretest` script running scripts/build-content.ts. `npm test` from a clean state: 46 files, 535 tests passed.
Next prompt: prompts/04-implement.md (group A, T44a). Group A: T01, T53, T02, T57 done. CL-055 applied. Before group E you supply docs/pinned-versions.yaml (U01).
Group I (2026-12-03): `npm test` 50 files, 570 tests passed; `npm run e2e` 123 passed; lint, check, lint:core-tests, supported:check, replay pass. Known gap: Grid row focus dims rows below axe contrast (MAP-08), noted in CL-085.
