# Vision

Internal tagline, never shown in the app: Learn it. Teach it. Don’t let it go dark.

The product is a map of what you understand, rendered as a living network.

- Each concept is a **node**. Prerequisites are **links**.
- Node health reflects mastery. Link health reflects how well you still remember both ends.
- When memory decays, links degrade and an **outage** is raised. Fixing it means reviewing cards, running a lab, or re-teaching the concept.
- Forgetting looks like infrastructure failing, so spaced repetition becomes something you can see.

**Learning loop per concept (the teaching loop):** Research, Write, Make cards, Run the lab, Teach back, Review forever. The platform tracks where each concept sits in that loop.

**Secondary hooks:**

- **Sabotage mode:** a seeded fault generator breaks a lab topology in a new way each run.
- **Setlist:** a custom learning plan, ordered by prerequisites and your weekly hours (see `curriculum.md`).
- **Postmortems:** after each lab you write what broke, the evidence, the fix, and how to prevent it.

## Interaction principles (CL-080)

1. **Every action starts at a node and returns to it.** Review, lab, and teach-back open from the node console on the Grid, and their results come back to the node.
2. **Every result shows on the map.** Reviews, completed labs, and teach-backs each produce a stepped scene event and a line of text.
3. **An outage belongs to an incident.** An incident has a cause, a clock, a fix order, and a visible close.
4. **A study day is a shift.** It opens with a handover of what changed and closes with a report.
5. **All pressure comes from real data.** Sabotage picks only author-written faults. Nothing changes mastery or health except reviews, labs, and teach-backs (SCR-02).

Not in scope: XP, levels, badges, leaderboards, celebration copy, idle camera motion, eased animation, and any mechanic that decays or breaks a node without a real review.

## Platform ecosystems

Concepts are vendor-neutral. Platform-specific commands, output, and quirks live in **platform views**, one file per concept per platform (see `content-schema.md`). Linux stays in the build as the host platform, because every lab needs end hosts and servers.

| Platform | Role in labs | Status |
| --- | --- | --- |
| Linux (Debian 13) | Hosts, servers, and switches (Linux bridges) | Initial build |
| FRR on Debian 13 | Routers, configured through `vtysh` | Initial build |
| Cisco IOS (IOSv) | Routers and switches | Roadmap |
| Juniper Junos OS | Routers, switches, firewalls | Roadmap |
| Fortinet FortiOS | Firewalls | Roadmap |

The schema accepts all five platform names from day one, so you can draft IOS, Junos, or FortiOS views early. They validate but are not shipped in the app until their platform is built.

**Differences the design must absorb.** An FRR router is a Linux box: the kernel holds interfaces, addresses, and routes, and FRR's `vtysh` adds Cisco-style modes with running and saved configuration on top of that same state. IOS uses CLI modes and keeps separate running and startup configuration. Junos edits a candidate configuration and applies it with a commit. FortiOS uses nested config trees that apply immediately. The shared network model stays platform-neutral, and each driver supplies syntax, prompts, and config lifecycle (see `design.md`).

## Roadmap

| Order | Scope | Entry condition |
| --- | --- | --- |
| 1 | Vertical slice: Linux hosts, FRR driver tier 1, fixtures only | Specs approved |
| 2 | V1: study plans, sabotage mode, calibration, FRR tiers 2 and 3, link checking | Slice drift review done |
| 3 | Cisco IOS (IOSv): driver, platform views, labs | Driver interface unchanged for two slices; real IOSv output available for golden files (Cisco Modeling Labs Free is one source; check its image license first) |
| 4 | Juniper Junos OS: driver, platform views, labs | Same as step 3, with real Junos output |
| 5 | Fortinet FortiOS: driver, platform views, labs | Same as step 3, with real FortiOS output |

## Lexicon

Themed names are the default. Every one has a plain equivalent, available as a settings toggle and always present as the accessible label.

| Themed | Plain | What it is |
| --- | --- | --- |
| The Grid | Map | 3D knowledge network |
| The Pit | Review queue | Today’s due flashcards |
| Outage | Alert | Degraded link or node needing attention |
| Breakdown | Lab | Prebuilt environment with objectives |
| Sabotage | Random fault | Seeded fault injection |
| Testimony | Teach-back | Your explanation, self-scored |
| Setlist | Study plan | Ordered, scheduled plan |
| On tour | Streak | Consecutive review days |
| Postmortem | Lab debrief | Post-lab write-up |
