# Design

Architecture, data model, 3D scene, and lab runtime. Every component here should trace to requirement IDs (see the traceability table in `tasks.md`).

## Stack

- **Build and language:** Vite, TypeScript with `strict` on.
- **UI framework:** Svelte 5. It compiles away, so the bundle stays small, and its stores map cleanly onto derived mastery state. The canvas mounts as one lazy component. Preact is the fallback if you would rather practice with a React-shaped API. Either works because the logic lives in `core`, not in components.
- **3D:** three.js used directly, loaded with a dynamic `import()`.
- **Data:** Dexie (IndexedDB), ts-fsrs, zod.
- **Content build:** a Node script using `yaml` and `gray-matter` that validates and emits a compiled bundle.
- **Tests:** Vitest for core, Playwright for end-to-end.
- **Deploy:** static output to Cloudflare Pages (free plan), with GitHub Pages as the fallback.

## Hosting on free services

Target: Cloudflare Pages, free plan. The app is static and keeps progress in the browser, so it needs no Workers, Functions, database, or API key. Limits that apply, from Cloudflare’s Pages limits page (checked 2026-11-27):

| Limit | Free plan | What it means here |
| --- | --- | --- |
| Builds per month | 500 | Treat every push as a build. Deploy from main only. |
| Build timeout | 20 minutes | The content compile and bundle stay far under this. |
| Concurrent builds | 1 | Pushes queue. |
| Files per site | 20,000 | Ship content as a few JSON bundles, not one file per card. |
| Size per file | 25 MiB | Fonts as woff2. Split the content bundle by domain if it grows. |

Workers with static assets is the alternative. Workers Builds gives 3,000 build minutes a month on the free plan. Either works. Start with Pages. Re-check these limits before relying on them.

The rest stays free by staying local. Tests run on your machine or in GitHub Actions (free for public repositories; confirm the current limits before using a private one). Fonts are self-hosted. The link checker runs locally. Nothing calls a paid API. If cloud sync ever joins the roadmap, it would need Workers plus storage, and that gets its own spec change and a fresh check of free limits.

## Repo layout

```
/CLAUDE.md    standing rules, loaded every session
/STATUS.md    current phase and task
/specs        the specification (this folder)
/prompts      one prompt per SDD step
/content      your curriculum: concepts, platform views, cards, labs, blueprints
/fixtures     sample content for the vertical slice
/plans        exported study plans
/scripts      build-time content compiler, validators, link checker
/src
  /core       pure TS: srs, scoring, planner, graph, lab/sim, lab/shell, lab/drivers (linux, ios)
  /data       Dexie schema, repositories, export/import, migrations
  /content    runtime loader for the compiled content bundle
  /ui         Svelte components, routes (2D views first), strings.ts (all UI copy)
  /scene      three.js: scene graph, instancing, picking, layout
  /styles     tokens.css, intensity levels, fonts
/tests        unit (core) and e2e (Playwright)
/docs         supported-commands.md
```

## Boundary rules

- `core` imports nothing from `data`, `ui`, or `scene`.
- `scene` imports types from `core` only.
- `ui` imports `core`, `data`, and lazily `scene`.
- A lint rule (import restrictions) enforces this, so the boundary is tested, not hoped for.

## Data flow

1. **Build:** `scripts/` validates `/content` and emits `content.json` and `graph.json`, each stamped with a content hash.
2. **Load:** the app loads the bundle, computes derived state (retrievability, mastery, health, outages) from content plus the progress database.
3. **Act:** reviews, lab runs, and teach-backs write to IndexedDB. Derived state recomputes and the views update.
4. **Orphans:** if a content ID disappears, its progress is kept and flagged as orphaned instead of deleted.

## Progress database (Dexie tables)

| Table | Key fields |
| --- | --- |
| `cards` | cardId, FSRS state fields, due, suspended, lapses |
| `reviews` | id, cardId, timestamp, rating, responseMs, confidence |
| `teachbacks` | id, conceptId, timestamp, text, keyPointHits, misconceptionHits, score |
| `labRuns` | id, labId, seed, startedAt, finishedAt, hintsUsed, resets, objectiveResults, transcript |
| `snapshots` | date, masteryByConcept, meanR |
| `outages` | id, kind, target, raisedAt, clearedAt |
| `plans` | id, yaml, createdAt |
| `settings` | key, value (weights, caps, thresholds, intensity, plain labels, enabled platforms) |
| `meta` | schemaVersion |

## 3D scene design

**Scene graph:** Scene, then Environment (wireframe grid floor), Clusters (one group per domain), NodeMeshes (one `InstancedMesh` per node type), LinkLines (one `LineSegments` with per-vertex health), PacketPool (about 32 reusable meshes), a CSS2D label layer for the focused node only, and a camera rig.

**Layout:** a force-directed layout runs once in a Web Worker and is cached by graph hash. Domains are pinned to cluster centers on a ring. **Stage sets height**, so knowledge grows upward from stage 0 like a rack tower.

**Data to visual mapping:**

| Data | Visual |
| --- | --- |
| Node type | Mesh shape (router hex prism, switch flat box, host cube, server tall box, firewall brick wall) |
| Mastery | Fill color and hatch density |
| Due card count | Concentric rings around the node, one per due card |
| Link health | Color, dash pattern, gap and spark when Down |
| Outage | Four-point spark glyph at the link midpoint, stepped animation |
| Selection | Cobalt outline |
| Lab topology | Same node meshes in a separate scene state, packets animate along links |

**Performance:**

- Render on demand: the loop runs only while something animates or the user interacts. Reduced motion means render-on-demand only.
- Instancing for nodes, a custom shader for per-edge dashes, pooled packets, no per-frame allocations.
- No post-processing. Outlines use an inverted-hull mesh on each instanced node type, and hatching is a fragment shader pattern. Animation is stepped at 2 to 4 steps per second.
- Picking by raycasting instanced meshes. Keyboard navigation moves focus in the 2D list and tweens the camera to the node.
- **Accessibility:** the canvas is `aria-hidden`. The 2D view is the accessible equivalent, plus a live region such as “3 outages, largest blast radius 7”.

**Design decision logged:** nodes need a visual type, so concept frontmatter gains an optional `node_type`, defaulting from domain. See `change-log.md` (CL-001).

## Lab runtime design

### Interface

```ts
interface LabRuntime {
  load(def: LabDefinition, opts?: { seed?: number; faults?: string[] }): void;
  exec(nodeId: string, line: string): ExecResult;
  snapshot(): NetworkState;          // serializable, used for grading and tests
  evaluate(): ObjectiveResult[];
  reset(): void;
  subscribe(fn: (e: SimEvent) => void): () => void;
}

interface ExecResult { stdout: string; stderr: string; exitCode: number; events: SimEvent[] }

type DropReason =
  | 'no_route' | 'arp_failed' | 'ttl_expired' | 'link_down' | 'vlan_mismatch'
  | 'filtered_drop' | 'filtered_reject' | 'port_closed' | 'mtu_exceeded';

type SimEvent =
  | { t: 'command_run'; node: string; command: string }
  | { t: 'packet_hop'; from: string; to: string; kind: 'arp' | 'icmp' | 'tcp' | 'udp' | 'dns' }
  | { t: 'packet_drop'; at: string; reason: DropReason }
  | { t: 'state_changed'; node: string; what: string };
```

A future real-VM runtime implements the same interface. Grading would then need state extraction from the guest, which is out of scope for now.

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

### Platform drivers

The network model and packet engine are platform-neutral. A platform driver owns everything that differs between operating systems: command syntax, prompts, output format, and configuration lifecycle.

```ts
interface PlatformDriver {
  readonly platform: 'linux' | 'ios';   // 'junos' | 'fortios' on the roadmap
  readonly configLifecycle: 'running-startup' | 'candidate-commit' | 'immediate';
  prompt(node: NodeState): string;
  exec(node: NodeState, line: string, net: NetworkModel): ExecResult;
  reload?(node: NodeState): void;       // IOS: restore the startup configuration
}
```

- **linux:** immediate lifecycle. Commands change state at once.
- **ios:** running-startup lifecycle. Commands change the running configuration. `copy running-config startup-config` writes the startup configuration. `reload` discards the running configuration and restores startup.
- **junos (roadmap):** candidate-commit lifecycle. Edits go to a candidate that `commit` applies.
- **fortios (roadmap):** immediate lifecycle with a nested config tree.

**IOS command parser.** One command tree per mode. Each typed word matches a unique keyword prefix in that mode, so `sh ip int br` works. No match prints `% Invalid input detected at '^' marker.`. Several matches print `% Ambiguous command:`. Too few words print `% Incomplete command.`. Modes and prompts: user EXEC (`GW1>`), privileged EXEC (`GW1#`), global configuration (`GW1(config)#`), interface configuration (`GW1(config-if)#`). `exit` moves up one mode and `end` returns to privileged EXEC.

### Grading

- **state** objectives are predicates evaluated on `snapshot()`: a route exists, a rule is absent, a service is listening, or `reachable(from, to, proto, port)` runs the packet engine against the current state.
- **observation** objectives scan the event log for a matching event.
- **question** objectives compare against the answer key.
- Objective evaluation is pure and re-runs after every command, so progress updates live.

Platforms with separate running and startup state (IOS) take an optional `config: running | startup` on state predicates, defaulting to running. A lab such as IOS01 asserts on startup to check that the fix survived a reload.
