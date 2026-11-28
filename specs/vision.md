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

## Platform ecosystems

Concepts are vendor-neutral. Platform-specific commands, output, and quirks live in **platform views**, one file per concept per platform (see `content-schema.md`). Linux stays in the build as the host platform, because every lab needs end hosts and servers.

| Platform | Role in labs | Status |
| --- | --- | --- |
| Linux | Hosts and servers | Initial build |
| Cisco IOS | Routers and switches | Initial build |
| Juniper Junos OS | Routers, switches, firewalls | Roadmap |
| Fortinet FortiOS | Firewalls | Roadmap |

The schema accepts all four platform names from day one, so you can draft Junos or FortiOS views early. The app hides any platform that is not enabled.

**Differences the design must absorb.** IOS uses CLI modes and keeps separate running and startup configuration. Junos edits a candidate configuration and applies it with a commit. FortiOS uses nested config trees that apply immediately. The shared network model stays platform-neutral, and each driver supplies syntax, prompts, and config lifecycle (see `design.md`).

## Roadmap

| Order | Scope | Entry condition |
| --- | --- | --- |
| 1 | Vertical slice: Linux hosts, IOS driver tier 1, fixtures only | Specs approved |
| 2 | V1: study plans, sabotage mode, calibration, IOS tiers 2 and 3, link checking | Slice drift review done |
| 3 | Juniper Junos OS: driver, platform views, labs | Driver interface unchanged for two slices; real Junos output available for golden files |
| 4 | Fortinet FortiOS: driver, platform views, labs | Same as step 3, with real FortiOS output |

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
