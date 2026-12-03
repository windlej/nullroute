# Design

Architecture, data model, 3D scene, and lab runtime. Every component here should trace to requirement IDs (see the traceability table in `tasks.md`).

## Stack

- **Build and language:** Vite, TypeScript with `strict` and `noUncheckedIndexedAccess` on.
- **UI framework:** Svelte 5. It compiles away, so the bundle stays small, and its runes (`$state`, `$derived`) map cleanly onto derived mastery state. The canvas mounts as one lazy component. The logic lives in `core`, not in components.
- **3D:** three.js used directly, loaded with a dynamic `import()`.
- **Data:** Dexie (IndexedDB), ts-fsrs, zod.
- **Content build:** a Node script using the `yaml` package (YAML 1.2) for every file. Markdown frontmatter is split off with a small local function, not `gray-matter`. Markdown bodies are rendered to HTML at build time by a hand-written subset renderer in `scripts/markdown.ts` (headings, paragraphs, lists, emphasis, inline and fenced code, https links; raw HTML is escaped). The force-directed layout is hand-written in `scripts/layout.ts`. Neither adds a dependency (CL-041). The script validates, renders, computes the 3D layout, and emits a compiled bundle.
- **Tests:** Vitest for core, Playwright for end-to-end.
- **Deploy:** Cloudflare Pages (free plan) builds from master through its Git integration, with GitHub Pages as the fallback.
- **Dev dependencies (approved, CL-009):** `@sveltejs/vite-plugin-svelte`, `svelte-check`, ESLint with `typescript-eslint`, `eslint-plugin-svelte`, and an import-boundary rule, Stylelint, `fake-indexeddb`, `@playwright/test`, `@axe-core/playwright`, `yaml`, and `@types/three` (CL-040, CL-041). The font subsetter is chosen at T02 and needs approval then.

## Hosting on free services

Target: Cloudflare Pages, free plan. The app is static and keeps progress in the browser, so it needs no Workers, Functions, database, or API key. Limits that apply, from Cloudflare’s Pages limits page (checked 2026-11-27):

| Limit | Free plan | What it means here |
| --- | --- | --- |
| Builds per month | 500 | Pages builds master only. Preview deployments are off. |
| Build timeout | 20 minutes | The content compile and bundle stay far under this. |
| Concurrent builds | 1 | Pushes queue. |
| Files per site | 20,000 | Ship content as a few JSON bundles, not one file per card. |
| Size per file | 25 MiB | Fonts as woff2. Split the content bundle by domain if it grows. |

Workers with static assets is the alternative. Workers Builds gives 3,000 build minutes a month on the free plan. Either works. Start with Pages. Re-check these limits before relying on them.

Deploy runs through the Pages Git integration, so no API token exists anywhere. GitHub Actions runs checks only (lint, unit and e2e tests, build, solution replay) and holds no secrets. The file-count and file-size budget check runs inside `npm run build`, so it fails both the CI build and the Pages build.

**No outbound requests (DAT-03, REF-05):** `index.html` sets a Content-Security-Policy with `connect-src 'self'` (full policy: `default-src 'self'; connect-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'self'`), and a Playwright test fails on any request that leaves the site's origin, except for a reference link the user opens.

The rest stays free by staying local. Tests run on your machine or in GitHub Actions (free for public repositories; confirm the current limits before using a private one). Fonts are self-hosted. The link checker runs locally. Nothing calls a paid API. If cloud sync ever joins the roadmap, it would need Workers plus storage, and that gets its own spec change and a fresh check of free limits.

## Repo layout

```
/CLAUDE.md    standing rules, loaded every session
/STATUS.md    current phase and task
/specs        the specification (this folder)
/prompts      one prompt per SDD step
/content      your curriculum: domains.yaml, concepts, platform views, cards, labs, blueprints, plan-templates
/fixtures     sample content for the vertical slice; fixtures/progress holds the dev:demo progress file (DEV-01)
/scripts      build-time content compiler, validators, layout, build checks, link checker
/src
  /core       pure TS: schema, srs, scoring, planner, graph, lab/sim, lab/shell, lab/drivers (linux, frr)
  /data       Dexie schema, repositories, export/import, migrations
  /content    runtime loader for the compiled content bundle
  /ui         Svelte components, views (2D first), state (derived state), strings.ts (all UI copy)
  /scene      three.js: scene graph, instancing, picking
  /styles     all app CSS: tokens.css, intensity levels, fonts. No <style> blocks in .svelte files (STY-05, CL-056)
/tests        unit (core), e2e (Playwright), golden (captured command output)
/docs         supported-commands.md (generated), pinned-versions.yaml (yours), demo scripts
/config       banned-word list, content warn-list
```

`core/schema` holds the zod schemas and their inferred types for every content file (concept, platform view, card, lab, plan template, blueprint), the compiled bundle and `graph.json`, plan YAML, and the progress export (CL-029). Every other module takes its content and file types from there.

## Boundary rules

- `core` imports nothing from `data`, `ui`, `scene`, or `src/content`, and uses no DOM or three.js APIs (NFR-01b).
- `scene` imports types from `core` only. It receives data from `ui` as parameters.
- `ui` imports `core`, `data`, `src/content`, and lazily `scene`.
- `data` imports `core` only.
- `src/content` imports `core` only.
- `scripts` imports `core` only (schemas, graph checks, and the lab runtime for solution replay).
- From `core/lab`, `ui` and `scene` import only the `LabRuntime` module (`core/lab/runtime.ts`), never simulator internals (LAB-07). `runtime.ts` re-exports every type the UI and scene need.
- A lint rule (import restrictions) enforces this, so the boundary is tested, not hoped for.

## Data flow

1. **Build:** `scripts/` validates `/content`, renders Markdown bodies to HTML, computes the force-directed layout, and emits `content.json` and `graph.json` (with node positions), each stamped with a content hash, into `public/` (git-ignored; `npm run dev` and `npm run build` run the script first). Cards for platforms that are not shipped are left out with their views. Duplicate concept, card, and lab IDs fail the build. Files for platforms not shipped (ios, junos, fortios) are validated and left out.
2. **Load:** `src/ui/state` loads the bundle through `src/content`, reads the progress database through `data`, and calls `core` to compute derived state (retrievability, mastery, health, outages). It writes outage raise and clear transitions and the daily snapshot (SCR-07) back through `data`.
3. **Act:** reviews, lab runs, and teach-backs write to IndexedDB. Derived state recomputes and the views update. Each stored review, completed lab run, and stored teach-back emits one map event on a single bus in `src/ui/state/map-events.svelte.ts` (MAP-09). The bus runs the propagation, the state-change stamps, the outage and incident clear stickers, and the live-region line (MAP-13, A11Y-05). `core` computes the transitions and returns codes and data; `ui` renders strings (CL-032).
4. **Orphans:** if a content ID disappears, its progress is kept and flagged as orphaned instead of deleted (DAT-04).
5. **Export:** the progress export records `schemaVersion` and the content hash of the loaded bundle (DAT-02d).

## Progress database (Dexie tables)

| Table | Key fields |
| --- | --- |
| `cards` | cardId, FSRS state fields, due, suspended, buriedUntil (study-day date), lapses |
| `reviews` | id, cardId, timestamp, rating, responseMs, confidence |
| `teachbacks` | id, conceptId, timestamp, text, keyPointHits, misconceptionHits, score |
| `labRuns` | id, labId, seed, startedAt, finishedAt, hintsUsed, resets, objectiveResults, transcript, postmortem (cause, evidence, fix, prevention, rubric ticks, score) |
| `snapshots` | date, masteryByConcept, meanR |
| `outages` | id, kind, target, raisedAt, clearedAt |
| `plans` | id, yaml, createdAt |
| `settings` | key, value (weights, caps, thresholds, leech threshold, reference age threshold, intensity, plain labels, enabled platforms among linux and frr, study-day rollover hour, lastView) |
| `meta` | schemaVersion |

Settings keys in use: `reviewCap` (default 100), `newCap` (10), `enabledPlatforms` (linux, frr), `rolloverHour` (4). ts-fsrs runs with default parameters and fuzz off, so schedules are deterministic. A review is due when its due time falls before the end of the current study day.

Derived, not stored: leech status comes from `lapses` and the leech threshold (SRS-07a). Plan item completion (PLN-05) comes from `reviews`, `teachbacks`, and `labRuns`, so `plans` stores no item status. Orphaned progress (DAT-04) is detected at load by comparing stored IDs with the bundle.

## 3D scene design

**Scene graph:** Scene, then Environment (wireframe grid floor), Clusters (one group per domain), NodeMeshes (one `InstancedMesh` per node type), LinkLines (one `LineSegments` with per-vertex health), PacketPool (about 32 reusable meshes), a CSS2D label layer for the focused node only, and a camera rig.

**Layout:** a force-directed layout runs at build time in `scripts/` and ships its positions in `graph.json`, so the layout is deterministic and needs no runtime worker. Domains are pinned to cluster centers on a ring. **Stage sets height**, so knowledge grows upward from stage 0 like a rack tower.

**Data to visual mapping:**

| Data | Visual |
| --- | --- |
| Node type (MAP-07) | Mesh shape (router hex prism, switch flat box, host cube, server tall box, firewall brick wall), from the domain's `default_node_type` in `content/domains.yaml` |
| Health state (from mastery) | Fill and hatch per the health table in `visual-identity.md`. No continuous color scale |
| Due card count | Concentric rings around the node, one per due card up to 8, then a count label |
| Link health | Color, dash pattern, gap and spark when Down |
| Outage | Four-point spark glyph at the link midpoint, stepped animation |
| Cleared outage (MAP-13b) | CLEARED sticker with time open at the link midpoint, in place of the spark, until the user leaves the view |
| Health state change (MAP-13a) | Stamp label above the node: old state, new state, M change |
| Misconception (SCR-10b) | Hollow ink triangle above the node |
| Selection | Cobalt outline |
| Lab topology | Same node meshes in a separate scene state, packets animate along links |

**Performance:**

- Render on demand: the loop runs only while something animates or the user interacts. The camera never drifts on its own. Reduced motion means render-on-demand only.
- Instancing for nodes, a custom shader for per-edge dashes, pooled packets, no per-frame allocations.
- No fog, no post-processing passes, flat materials only. A scene test asserts all three (STY-03). Outlines use an inverted-hull mesh on each instanced node type, and hatching is a fragment shader pattern. Animation is stepped at 2 to 3 steps per second, so no effect exceeds three flashes per second (A11Y-03).
- **Reduced motion (A11Y-02):** one source in `src/ui/state` combines the OS preference and the intensity dial. CSS reads it as a root attribute. `scene` receives it as a parameter. It turns off flicker, glitch, jitter, scrolling tickers, the Aging blink, the Down shake, and packet animation, and the views show static indicators instead.
- **Target machine (MAP-06):** MacBook Air 15-inch, Apple M4 (Mac16,13), 16 GB memory, built-in Retina display at 2880 x 1864, running the Chromium build that Playwright installs. T22 measures frame time on this machine.
- Picking by raycasting instanced meshes. Keyboard navigation moves focus in the 2D list and tweens the camera to the node.
- **Accessibility:** the canvas is `aria-hidden`. The 2D view is the accessible equivalent, plus a live region such as “3 outages, largest blast radius 7”.

**3D action list (A11Y-01).** Each action below has a 2D equivalent that works by keyboard alone and has an accessible name. Adding a 3D action means adding it here and to its 2D equivalent.

| 3D action | 2D equivalent |
| --- | --- |
| Select a node | Focus its row in the list or table |
| Read a node's health, mastery, and due count | Columns in its row |
| Read a link's health | The prerequisites column of the dependent row |
| Change zoom level (all domains, one domain, one concept) | Zoom control and domain filter |
| Open the node console and choose an action (MAP-12) | Enter on its row, then the console’s buttons |
| Open the selected concept | Double-click its row, or the console’s concept link |
| Show an incident on the map (MAP-14) | Select the incident in the Outages list |
| Open an outage and choose a fix path | The Outages panel |
| Follow a packet's path in a lab | The 2D trace list and 2D topology view |

**Design decision logged:** nodes need a visual type. The domain default comes from `content/domains.yaml` (CL-014). A per-concept `node_type` override is CL-001, still open.

## Strings file (VOX-03 to VOX-06)

All UI copy lives in `src/ui/strings.ts`. Each entry has a `kind`:

| Kind | Fields | Rule |
| --- | --- | --- |
| label | `themed`, `plain` | Names a thing. Themed and plain may differ. |
| instruction | `themed`, `plain` | Themed and plain are identical (VOX-06). |
| error | `what`, `where`, `fix`, each with `themed` and `plain` | All three parts are present (VOX-04). Themed and plain are identical (VOX-06). |
| empty | `text` and `action`, each with `themed` and `plain` | Both parts are present (VOX-03). |

A strings-file test checks these rules, and the copy lint (VOX-05b) runs over every value.

**Strings across the core boundary (CL-032).** `core` cannot import `strings.ts`. Simulator output, including the LAB-02 not-simulated line and FRR messages, lives in `core/lab/drivers` and is outside the strings file (VOX-05a) and the copy lint (VOX-05c). Any other user-facing text that comes from `core` is a code plus data, and `ui` renders it from `strings.ts`: planner reasons (PLN-03b), outage fix paths (MAP-04c), and validation results shown in the app (PLN-06b, DAT-02b).

## Views

Each view lives in `src/ui/views`. Views read derived state from `src/ui/state` and never call `data` for derived values.

| View | Requirements |
| --- | --- |
| Grid: 2D list and table, lazy 3D canvas | MAP-01 to MAP-05, MAP-07, MAP-13, A11Y-01, A11Y-05 |
| Node console (a window on the Grid) | MAP-12, SCR-09, SCR-10b |
| Concept page | CNT-08, REF-03a, REF-03c, REF-03d, SCR-02, SCR-03, SCR-10a |
| Review | SRS-01 to SRS-05, SRS-06, SRS-07b, REF-04b |
| Lab: terminal, objectives, hints, reset, 2D and 3D topology | LAB-04, LAB-05, LAB-08, LAB-09, LAB-12, REF-03b |
| Dashboard | SCR-04, SCR-05, SCR-06, SCR-08 |
| Outages panel, with the scene | MAP-04b to MAP-04g, MAP-14 |
| Ticker band and status strip | STY-06, VOX-08 |
| Settings | STY-01, STY-02, PLT-02c, SRS-02 caps, SCR-01 weights, study-day rollover hour |
| Export and import | DAT-02 |
| Diagnostic and plan builder | PLN-01 to PLN-06 |
| Authoring dashboard (dev builds only) | CNT-06 |

`src/ui/state` holds the rune-based derived state described in data flow step 2, the reduced-motion source, and `lastView` (VOX-01a).

## Build checks

Each check is one module in `scripts/`. `npm run build` runs all of them except the link checker.

| Check | Requirements |
| --- | --- |
| Content validator | CNT-01 to CNT-03, CNT-05b, REF-01, REF-02, REF-04a, REF-07, PLT-01, PLT-03a, LAB-06a |
| Markdown subset renderer | CNT-08 |
| Layout | MAP-01 |
| Core test-file check (CI) | NFR-01a |
| Fixture warning | CNT-04b |
| Budget check | NFR-04b |
| Copy lint over `strings.ts`, banned-word list in a repo config file | VOX-02, VOX-05b |
| Content style check, warn-list in a repo config file | VOX-09 |
| Token hue check over `tokens.css` | STY-04b |
| Solution replay, also run in CI; its results feed the authoring dashboard | LAB-06b, CNT-06d |
| Link checker (`npm run check-links`, never run by the build) | REF-06 |
| Local Vite plugin that recompiles content on save in dev mode (no new dependency) | CNT-07 |

## Lab runtime design

### Interface

```ts
interface LabRuntime {
  load(def: LabDefinition, opts?: { seed?: number; faults?: string[] }): void;
  nodes(): NodeInfo[];
  openSession(nodeId: string): SessionId;   // one per terminal
  prompt(session: SessionId): string;       // current driver's prompt, e.g. gw1(config)#
  exec(session: SessionId, line: string): ExecResult;
  snapshot(): NetworkState;          // serializable, used for grading and tests
  evaluate(): ObjectiveResult[];
  answer(objectiveId: string, choice: number): void;   // question objectives
  events(): SimEvent[];              // everything emitted since load or reset
  reset(): void;                     // also clears every session's driver mode
  subscribe(fn: (e: SimEvent) => void): () => void;
}

type SessionId = string;
interface NodeInfo { id: string; hostname: string; shell: boolean; routing?: 'frr' }
interface ExecResult { stdout: string; stderr: string; exitCode: number; events: SimEvent[] }

type DropReason =
  | 'no_route' | 'arp_failed' | 'ttl_expired' | 'link_down' | 'vlan_mismatch'
  | 'forwarding_off' | 'filtered_drop' | 'filtered_reject' | 'port_closed' | 'mtu_exceeded';

type SimEvent =
  | { t: 'command_run'; tick: number; node: string; driver: ShippedPlatform; command: string }
  | { t: 'packet_hop'; from: string; to: string; kind: 'arp' | 'icmp' | 'tcp' | 'udp' | 'dns' }
  | { t: 'packet_drop'; at: string; reason: DropReason }
  | { t: 'state_changed'; node: string; what: string };
```

The interface keeps the lab UI and scene out of the simulator's internals, and a lint rule enforces it (LAB-07). `runtime.ts` re-exports `LabDefinition`, `NodeInfo`, `SessionId`, `ExecResult`, `NetworkState`, `ObjectiveResult`, `SimEvent`, `DropReason`, and `ShippedPlatform`. For the transcript (LAB-11a), the UI stores each `command_run` event with the wall-clock time at which it received it. The `command` of a `command_run` event is the canonical keyword path without arguments or options, after abbreviation expansion: `ip route`, `ip addr`, `show ip route`, `interface`. A line the simulator does not run, or that the FRR parser rejects, emits none. `ExecResult.events` holds only `command_run`; packet and state events reach the UI through `subscribe`.

### Packet engine

Every network command boils down to one function that delivers a packet and returns a trace.

1. **Source route lookup** with longest-prefix match. No match: drop with `no_route` (“Network is unreachable”).
2. **Next hop:** the gateway if the route has one, else the destination itself (on-link).
3. **Layer 2 resolution:** check the neighbor table. If missing, broadcast ARP within the same L2 domain (same switch fabric and VLAN). No responder: neighbor goes FAILED and the packet drops with `arp_failed` (“Destination Host Unreachable”).
4. **Forward** across switches to the next node.
5. **At a router:** if the destination is local, deliver. Otherwise, if forwarding is off, drop. Decrement TTL (at zero, drop with `ttl_expired` and send an ICMP time-exceeded reply). Apply NAT and filter rules, then look up the route again.
6. **At the destination:** run the input filter. If a service listens on the port, accept. If not, reply with a reset (`port_closed`, which is “connection refused”). If the filter drops, nothing replies (a timeout).
7. **Replies** travel the reverse path with their own route lookups. That is what makes asymmetric-routing faults possible.

**Command mapping:** `ping` is ICMP echo. `traceroute` is a series with increasing TTL. `curl` and `nc` are TCP connects. `dig` is a UDP packet to port 53 plus a zone lookup.

**Determinism:** no wall clock. Time is virtual ticks. The seed only affects which fault sabotage mode picks. Timeouts print preset durations.

### Shell

- Tokenizer, then a small parser for `cmd args | cmd args` pipes and `>` redirects into writable virtual files.
- A virtual filesystem with a few read-only files (`/etc/hosts`, `/proc` stubs) and authored writable ones (`/etc/resolv.conf`, `/etc/nftables.conf`, unit files).
- Each node has its own hostname, prompt, and state. The terminal UI switches between nodes that have `shell: true`.
- On a node with `routing: frr`, typing `vtysh` hands the terminal to the FRR driver until `exit` from its top mode or `end` then `exit`.

### Platform drivers

The network model and packet engine are platform-neutral. A platform driver owns everything that differs between operating systems: command syntax, prompts, output format, and configuration lifecycle.

```ts
type SchemaPlatform = 'linux' | 'frr' | 'ios' | 'junos' | 'fortios';  // content schemas (PLT-02a, PLT-02b)
type ShippedPlatform = 'linux' | 'frr';                                // drivers, settings, events (PLT-02c)

interface PlatformDriver {
  readonly platform: ShippedPlatform;
  readonly configLifecycle: 'running-saved' | 'candidate-commit' | 'immediate';
  prompt(node: NodeState, session: DriverSession): string;
  exec(node: NodeState, session: DriverSession, line: string, net: NetworkModel): ExecResult;
  restore?(node: NodeState): void;   // FRR: restart restores the saved configuration (V1)
}
```

**One node, two drivers.** A router node is a Linux node with `routing: frr`. Both drivers act on the same node state: interfaces, addresses, routes, and the forwarding flag. FRR's configuration is a layer over that state. An address or static route set in `vtysh` updates the running configuration and the node state together. A route added with `ip route` in the Linux shell appears in FRR as a kernel route. The saved configuration belongs to FRR alone. The mode a session is in (`DriverSession`) is per terminal, not per node, and a lab reset clears it.

- **linux:** immediate lifecycle. Commands change state at once.
- **frr:** running-saved lifecycle. Commands change the running configuration at once. `write memory` saves it. Restarting FRR (`systemctl restart frr`) restores the saved configuration (PLT-05, V1).
- **ios (roadmap):** running-startup with `reload`, mapped onto the same running-saved lifecycle.
- **junos (roadmap):** candidate-commit lifecycle. Edits go to a candidate that `commit` applies.
- **fortios (roadmap):** immediate lifecycle with a nested config tree.

**FRR command parser.** One command tree per `vtysh` mode. Each typed word matches a unique keyword prefix in that mode, so `sh ip ro` works. The tree holds every keyword the pinned release has in that mode, simulated or not, so ambiguity matches the real CLI; choosing an unsimulated keyword prints the not-simulated line. Unknown, incomplete, and ambiguous input print the pinned release's messages exactly as captured. Prompts and modes follow the capture: exec (`gw1#`), global configuration (`gw1(config)#`), interface configuration (`gw1(config-if)#`). `exit` moves up one mode and `end` returns to exec.

### Grading

- **state** objectives are predicates evaluated on `snapshot()`: a route exists, a rule is absent, a service is listening, or `reachable(from, to, proto, port)` runs the packet engine against the current state.
- **observation** objectives scan the event log for a matching event.
- **question** objectives compare against the answer key.
- Objective evaluation is pure and re-runs after every command, so progress updates live.

Platforms with separate running and saved state (FRR) take an optional `config: running | saved` on state predicates, defaulting to running. A lab such as RTR01 asserts on saved to check that the fix survived a restart (V1).
