# Tasks

Each task is under half a day, cites requirement IDs, and has a verification. **Vertical slice = T01 to T21, T23 to T30, T46, T47, T49, T50, T51, T53, T54, and T57**, using fixtures only. Everything else is V1 or later. Do T50 before T25, because the shell sits on the platform driver interface.

## Vertical slice build order

Tasks within a group run in the order listed. Each group ends with a drift review.

| Group | Tasks | Result |
| --- | --- | --- |
| A | T01, T02, T53, T57 | Scaffold, styles, copy lint, style lint |
| B | T03, T04, T05, T46, T06, T49 | Content pipeline, references, fixtures, platform views |
| C | T07, T08, T09, T10, T11 | Spaced repetition end to end |
| D | T12, T13, T14, T15, T16, T17, T47 | Scoring, 2D map, dashboard, references panel |
| E | T50, T23, T24, T25, T51, T26, T27, T28, T30 | Lab simulator, IOS driver, lab UI |
| F | T18, T19, T20, T21, T29, T54 | 3D map, packet animation, quiet home |

T56 (deploy and budget check) can run any time after group A. Doing it early surfaces free-tier limits before they matter.

## Slice 0: Foundations

- **T01 Scaffold.** Vite, TypeScript strict, Svelte, Vitest, ESLint with import-boundary rules. *Reqs:* NFR-01, NFR-03. *Verify:* `npm test` passes; lint fails when a file in `core` imports from `ui`.
- **T02 Style tokens and intensity dial.** `tokens.css` from `visual-identity.md`, three intensity classes (Plain, Print, Static), plain-labels toggle, font loading, display font chosen by comparing the candidates at three sizes. *Reqs:* STY-01, STY-02, A11Y-02. *Verify:* toggling the dial changes the root class; with reduced motion emulated, no animation runs at level 2.

## Slice 1: Content pipeline

- **T03 Zod schemas** for concept, platform view, card, lab, blueprint, plan. *Reqs:* CNT-01, CNT-05. *Verify:* unit tests with the valid and invalid examples from `content-schema.md`.
- **T04 Build script.** Parse, validate, emit `content.json` and `graph.json` with a hash. *Reqs:* CNT-01, CNT-03, CNT-04. *Verify:* each error type has a bad fixture, and each error names file path and field.
- **T05 DAG check** with cycle path reporting. *Reqs:* CNT-02. *Verify:* a fixture cycle prints the full path.
- **T06 Fixtures:** 5 concepts, 15 cards, the Dead Air lab, and one IOS platform view with references. *Reqs:* CNT-04. *Verify:* build passes; production build warns about fixtures.

## Slice 2: Spaced repetition

- **T07 FSRS wrapper** in `core/srs` with an injectable clock. *Reqs:* SRS-01, SRS-04. *Verify:* Good on a new card schedules it later than Again; results are deterministic.
- **T08 Dexie schema and repositories.** *Reqs:* DAT-01. *Verify:* write, reload, read (fake-indexeddb in unit tests).
- **T09 Queue builder** with caps, interleave, and enabled-platform filtering. *Reqs:* SRS-02, SRS-03, PLT-06. *Verify:* a unit test with ten cards from one concept plus others never yields more than three in a row, and a card for a disabled platform is not queued.
- **T10 Review UI** for the three card types plus optional confidence. *Reqs:* SRS-04, SRS-05. *Verify:* demo script and an e2e review.
- **T11 Export and import** versioned JSON with migrations. *Reqs:* DAT-02. *Verify:* round-trip equality; an older-version fixture migrates.

## Slice 3: Scoring and the 2D map

- **T12 Mastery formula** from `scoring.md` using the test vectors. *Reqs:* SCR-01, SCR-02. *Verify:* vectors pass; opening a concept page writes nothing to the database.
- **T13 Health states** for nodes and links, including Unseen. *Reqs:* MAP-01, A11Y-04. *Verify:* table-driven threshold tests.
- **T14 Outage detection** with hysteresis and blast radius. *Reqs:* MAP-04. *Verify:* R falls to 0.65 and raises; rises to 0.75 and stays raised; rises to 0.82 and clears.
- **T15 Teach-back UI and scoring.** *Reqs:* SCR-03. *Verify:* penalty math unit-tested; entry persisted.
- **T16 2D map** as list and table with health, mastery, due counts, and keyboard navigation. *Reqs:* MAP-02, A11Y-01, A11Y-04. *Verify:* automated axe check and a keyboard-only walkthrough.
- **T17 Dashboard v0.** *Reqs:* SCR-04. *Verify:* values match hand-computed fixture values.

## Slice 4: The 3D map

- **T18 Lazy scene** with instanced nodes and static links. *Reqs:* MAP-01, MAP-05. *Verify:* bundle analysis shows three.js absent from the main chunk.
- **T19 Health mapping and outage sparks.** *Reqs:* MAP-01, MAP-04, A11Y-03. *Verify:* reviewing a card changes link style; no effect exceeds three flashes per second.
- **T20 Zoom levels, selection, and focus sync** with the 2D view. *Reqs:* MAP-03, A11Y-01. *Verify:* selecting in either view selects in both.
- **T21 Reduced motion and render-on-demand.** *Reqs:* A11Y-02, STY-01. *Verify:* with reduced motion emulated, no animation frame loop runs while idle.
- **T22 Performance harness** with 300 synthetic nodes. *Reqs:* MAP-06 (V1). *Verify:* p95 frame time at or under 16.7 ms on the target laptop.

## Slice 5: Lab simulator

- **T23 Network model types** and a builder from a lab definition. *Reqs:* LAB-01. *Verify:* Dead Air loads into a valid state snapshot.
- **T24 Packet engine:** route lookup, ARP, forwarding, drop reasons. *Reqs:* LAB-02, LAB-03. *Verify:* one small topology test per drop reason.
- **T25 Shell and Linux Tier 1 commands** with golden tests. *Reqs:* LAB-02. *Verify:* output matches files captured from a real Linux VM.
- **T26 Objective evaluator** for state, observation, and question kinds. *Reqs:* LAB-03. *Verify:* Dead Air objectives flip as the fix is applied.
- **T27 Lab UI:** terminal, objectives panel, hint ladder, reset. *Reqs:* LAB-04, LAB-05. *Verify:* an e2e run completes Dead Air.
- **T28 Solution replay** in CI. *Reqs:* LAB-06. *Verify:* breaking the solution on purpose fails CI.
- **T29 Packet events** drive the scene and a 2D trace list. *Reqs:* LAB-07, LAB-08. *Verify:* ping animates hops; with reduced motion, a static trace list appears instead.
- **T30 Lab score feeds mastery.** *Reqs:* SCR-01. *Verify:* completing a lab raises M by exactly its weighted L contribution.

## Slice 6: V1 backlog (suggested order)

- **T31 Postmortem and rubric** (LAB-09), **T32 graph closure and topological sort** (PLN-03), **T33 weekly scheduler** (PLN-02, PLN-04), **T34 diagnostic** (PLN-01), **T35 plan UI and YAML export** (PLN-03, PLN-06), **T36 replan** (PLN-05).
- **T37 sabotage mode** (LAB-10), **T38 calibration view** (SCR-05), **T39 blueprint readiness** (SCR-06), **T40 authoring dashboard** (CNT-06), **T41 leech handling** (SRS-07), **T42 daily snapshots and trend** (SCR-07).
- **T43 Playwright flows** (NFR-02), **T44 CI: lint, tests, and build on every push** (NFR-01), **T45 drift review** and spec update.

*Verify for T32:* a property test asserts every plan item appears after all its prerequisites.

## Slice 7: References, platforms, and copy

- **T46 Reference schema and validator rules.** Types, https only, RFC id must appear in the URL, roles, primary required to publish. *Reqs:* REF-01, REF-02. *Verify:* bad fixtures for an http URL, an RFC entry whose id is missing from its URL, and a published concept with no primary reference.
- **T47 References panel and card Source link.** *Reqs:* REF-03, REF-04, REF-05. *Verify:* e2e checks that links open with `noopener noreferrer`, the panel groups by role, and the Source link appears only after reveal. The network log shows no request to documentation sites on page load.
- **T48 Link checker and stale-reference report** (V1). *Reqs:* REF-06, REF-07, REF-08. *Verify:* the script flags a dead URL fixture, an old verified date, and an obsoleted primary RFC. The default build never calls it.
- **T49 Platform view schema, loader, and enabled-platform setting.** *Reqs:* PLT-01, PLT-02, PLT-06. *Verify:* a junos view validates but does not appear while junos is disabled, and a disabled-platform card is not queued.
- **T50 PlatformDriver interface.** Move the Linux commands behind it. *Reqs:* PLT-03, LAB-07. *Verify:* the existing simulator tests pass through the driver unchanged.
- **T51 IOS driver tier 1.** Mode state machine, abbreviations, IOS error messages, tier 1 commands. *Reqs:* PLT-04. *Verify:* golden files from the pinned release (marked unverified until captured), plus one test each for ambiguous, incomplete, and invalid input.
- **T52 Running and startup config, reload, startup objectives** (V1). *Reqs:* PLT-05. *Verify:* in the IOS01 fixture the fix is lost on reload until saved, and the startup objective flips only after `copy running-config startup-config`.
- **T53 Strings file and copy lint.** One strings file with themed and plain variants, banned patterns, empty-state and error conventions. *Reqs:* VOX-02 to VOX-06. *Verify:* lint fails on an exclamation mark and on a banned word, and a missing plain variant fails the build.
- **T54 Quiet-by-default home.** Open on the Grid, status strip, emphasis scaling. *Reqs:* VOX-01, VOX-07, VOX-08, STY-06. *Verify:* the app loads to the Grid with no welcome modal, the ticker band shows only live values and pauses on hover, a screenshot test shows healthy nodes at the lowest emphasis tier, and the home view has no sentence-length text.
- **T55 Content style check** (V1). *Reqs:* VOX-09. *Verify:* a fixture with a filler opener produces a warning and the build still passes.
- **T57 Style lint.** Stylelint rules banning gradient functions, blur in `box-shadow`, `text-shadow`, and `filter`, and `backdrop-filter`; a check that the palette tokens contain no green hue. *Reqs:* STY-03, STY-04, STY-05. *Verify:* lint fails on fixture CSS containing `linear-gradient(` and on `box-shadow: 0 0 8px`, and passes on `box-shadow: 4px 4px 0`.
- **T56 Deploy and budget check.** Cloudflare Pages project deploying from main, plus a CI step that counts files and the largest file in `dist`. *Reqs:* NFR-03, NFR-04, NFR-05. *Verify:* CI fails on a fixture build with 20,000 files or a 25 MiB file, and the deployed site completes a card review with no request to any host other than its own.

## Traceability

| Requirements | Components | Tasks | Verified by |
| --- | --- | --- | --- |
| CNT | `scripts/`, zod schemas | T03 to T06, T40 | build tests on bad fixtures |
| SRS | `core/srs`, `data`, `ui/review` | T07 to T10, T41 | unit tests, e2e |
| LAB | `core/lab`, `ui/lab`, `scene` | T23 to T31, T37 | golden files, solution replay, e2e |
| SCR | `core/scoring`, `ui/dashboard` | T12 to T17, T38, T39, T42 | test vectors |
| PLN | `core/planner`, `ui/plan` | T32 to T36 | property tests |
| MAP | `scene`, `ui/map` | T13, T14, T16, T18 to T22 | bundle check, perf harness |
| STY, A11Y | `styles`, `ui`, `scene` | T02, T16, T19, T21, T57 | axe, reduced-motion emulation, style lint |
| DAT | `data` | T08, T11 | round-trip test |
| NFR | repo, CI | T01, T43, T44, T56 | CI results |
| REF | `scripts/`, zod schemas, `ui/lesson` | T46 to T48 | bad fixtures, e2e, link-check run |
| PLT | `content/platforms`, `core/lab/drivers` | T49 to T52 | golden files, driver tests |
| VOX | `ui/strings`, lint, `scene`, `ui/home` | T53 to T55 | lint, screenshot test |

To check coverage, take any requirement ID and confirm at least one task cites it and at least one test or demo verifies it. A requirement with neither is a spec gap.
