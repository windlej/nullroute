# Content schemas

All files are plain text in git. Zod schemas in the repo are the source of truth; these examples are the human-readable form. Everything below is **example content** and would live in `/fixtures`, where every file carries `fixture: true`. Reference URLs marked as placeholders use example.com and carry `placeholder: true`.

All YAML, including Markdown frontmatter, is parsed as YAML 1.2 with the `yaml` package, so dates such as `verified: 2026-11-27` stay strings. Every list index in content (choice answers, hint levels aside) is 0-based.

## Domain list: `content/domains.yaml`

One authored list of domains. Concepts must use a domain from it. Each domain sets the default `node_type` for its concepts in the 3D scene (router, switch, host, server, firewall). A per-concept override is CL-001.

```yaml
fixture: true
domains:
  - { id: routing, title: Routing, default_node_type: router }
  - { id: linux-basics, title: Linux basics, default_node_type: host }
```

## Concept file: `content/concepts/net-default-gateway.md`

```yaml
---
fixture: true
id: net-default-gateway
title: Default gateway
domain: routing       # must exist in content/domains.yaml
track: NET            # NET | LNX | TSH | RTR
stage: 1
prerequisites: [net-cidr-subnet-masks, net-arp]
tags: [routing, troubleshooting, blueprint:core]
difficulty: 1         # 1 to 5
status: draft         # draft | review | published
platforms: [linux, frr]   # platform views that exist for this concept
est_minutes: { write: 90, cards: 30, lab: 20, teachback: 15 }
why_it_matters: One or two sentences, in your own words.
references:
  - key: rfc1122-gw     # unique within the concept and its platform views; cards point here
    type: rfc           # rfc | standard | man | vendor | book | other
    id: 1122            # required for type rfc; the url must contain /rfc1122 followed by end, '#', or '.'
    title: Requirements for Internet Hosts - Communication Layers
    section: '3.3.1'
    url: 'https://www.rfc-editor.org/rfc/rfc1122#section-3.3.1'
    role: primary       # primary | reference | further
    verified: 2026-11-27
  - key: man-ip-route
    type: man
    title: ip-route(8)
    url: 'https://man7.org/linux/man-pages/man8/ip-route.8.html'
    role: reference
    verified: 2026-11-27
open_questions: []    # things you still need to verify
rubric:
  key_points:
    - Off-subnet traffic is sent to the gateway's MAC, not the destination's
    - Explains what happens when no default route exists
  misconceptions:
    - The gateway IP goes in the packet's destination field
---
```

The body is Markdown with three required H2 sections, **Use it**, **Break it**, and **Fix it**, plus an optional **Go deeper**. A published concept needs all three required sections and a `why_it_matters` field. The concept body stays vendor-neutral. Commands and output belong in platform views.

A concept does not list its labs. A lab's `concepts` list decides which concepts the lab's score feeds (see `scoring.md`).

## Platform view file: `content/platforms/frr/net-default-gateway.md`

One file per concept per platform. Files for `ios`, `junos`, and `fortios` use the same format. They validate but are left out of the content bundle until their platform is built.

```yaml
---
fixture: true
concept: net-default-gateway
platform: frr                  # linux | frr | ios | junos | fortios
release: FRR <version> on Debian 13   # pin the version the Debian 13 package installs
modes: [exec, global-config]
references:
  - key: frr-static-routes
    type: vendor
    title: Title of the FRR documentation page
    url: 'https://example.com/replace-with-the-real-page'
    placeholder: true
    role: primary
    release: FRR <version>
    verified: 2026-11-27
---
```

The body uses four H2 sections: **Show it** (for example `show ip route` in `vtysh`), **Configure it** (`ip route 0.0.0.0/0` followed by a next hop in `vtysh` configuration mode), **Break it**, and **Fix it**.

## References and documentation links

Concepts, platform views, and labs can all carry references. Each reference has a `key`, type, title, https URL, role, and verified date. RFC entries add `id` and `section`. Vendor entries can add `release`. A placeholder entry adds `placeholder: true`. An RFC entry can add `obsoleted_by`, the integer number of the RFC that replaces it (REF-07).

- **primary:** the source your explanation rests on. A published concept needs at least one.
- **reference:** lookups you expect to reuse, such as man pages, command references, and configuration guides.
- **further:** optional reading.

The lesson page shows one References panel that merges the concept’s references with those of each enabled platform view, grouped by role. A card can point to one entry by its `key` with `ref`, which appears as a Source link after the answer is revealed. Only titles and URLs are stored, never documentation text.

## Card file: `content/cards/net-default-gateway.yaml`

```yaml
- id: card-gw-001
  fixture: true
  concept: net-default-gateway
  platform: linux          # any | linux | frr | ios | junos | fortios (default any)
  type: predict-output     # recall | predict-output | troubleshoot
  front: |
    Host 10.0.1.50/24 pings 10.0.2.20. ip route shows only
    10.0.1.0/24 dev eth0. What does ping report, and why?
  back: |
    Network is unreachable. No route matches 10.0.2.20, so the
    kernel never sends a packet.
  snippet: { lang: text, content: 'ping: connect: Network is unreachable' }
  ref: man-ip-route        # optional: a reference key from the concept or its platform views

- id: card-gw-002
  fixture: true
  concept: net-default-gateway
  platform: frr
  type: predict-output
  front: |
    show ip route in vtysh lists only connected routes for
    10.0.1.0/24 and 10.0.2.0/24. A packet arrives for 10.0.3.9.
    What does the router do?
  back: |
    It drops the packet and sends an ICMP destination unreachable to
    the sender. No route matches and no default route exists.

- id: card-gw-003
  fixture: true
  concept: net-default-gateway
  platform: linux
  type: troubleshoot
  steps:
    - prompt: A host can ping its neighbor but not the internet. First command?
      reveal: ip route. Check for a default route before anything else.
    - prompt: There is a default route. Next check?
      reveal: ip neigh. Is the gateway's MAC resolved or FAILED?
```

## Lab file: `content/labs/lab-dead-air.yaml`

The topology describes the network healthy. `default_fault` names the fault applied when sabotage mode is off. Each pool fault carries its own solution, and CI replays every one (LAB-06).

```yaml
fixture: true
id: lab-dead-air
title: Dead Air
stage: 1
difficulty: 1
est_minutes: 20
concepts: [net-default-gateway, net-arp, net-ipv4-addressing]
platforms: [linux, frr]
references:
  - key: rfc826
    type: rfc
    id: 826
    title: An Ethernet Address Resolution Protocol
    url: 'https://www.rfc-editor.org/rfc/rfc826'
    role: reference
    verified: 2026-11-27
story: |
  Priya on the 10.0.1.0/24 LAN can't reach the file server at
  10.0.2.20. Everyone on her side of the building says the same.
  You have a shell on her workstation and on the gateway router.
topology:
  nodes:
    - id: ws1
      type: host
      os: linux
      shell: true
      interfaces:
        - { name: eth0, ip: 10.0.1.50/24, link: sw1/swp1 }
      routes:
        - { dst: default, via: 10.0.1.1 }
    - id: sw1
      type: switch
      os: linux                         # a Linux bridge, no shell in the slice
      ports:
        - { name: swp1 }                # vlan defaults to 1
        - { name: swp2 }
    - id: gw
      type: router
      os: linux
      routing: frr                      # vtysh hands input to the FRR driver
      hostname: gw1
      shell: true
      ip_forwarding: true
      interfaces:
        - { name: eth0, ip: 10.0.1.1/24, link: sw1/swp2, admin: up }
        - { name: eth1, ip: 10.0.2.1/24, link: sw2/swp1, admin: up }
    - id: sw2
      type: switch
      os: linux
      ports:
        - { name: swp1 }
        - { name: swp2 }
    - id: fs1
      type: server
      os: linux
      interfaces:
        - { name: eth0, ip: 10.0.2.20/24, link: sw2/swp2 }
      routes:
        - { dst: default, via: 10.0.2.1 }
      services:
        - { port: 445, proto: tcp, state: listening }
default_fault: no-default-route
fault_pool:                          # each fault has its own question and solution
  - id: no-default-route
    apply: { node: ws1, remove_route: default }
    question: { prompt: What fails first for ws1?, choices: [ARP for the server, Route lookup for 10.0.2.20, TCP handshake], answer: 1 }
    solution:
      - { node: ws1, run: 'ip route add default via 10.0.1.1' }
  - id: wrong-gateway
    apply: { node: ws1, set_route: { dst: default, via: 10.0.1.99 } }
    question: { prompt: What fails first for ws1?, choices: [Route lookup, ARP for 10.0.1.99, TCP handshake], answer: 1 }
    solution:
      - { node: ws1, run: 'ip route del default' }
      - { node: ws1, run: 'ip route add default via 10.0.1.1' }
  - id: gw-iface-shutdown
    apply: { node: gw, set_interface_admin: { name: eth1, admin: down } }
    question: { prompt: Where does the packet die?, choices: [Route lookup on ws1, Route lookup on gw, ARP on ws1], answer: 1 }
    solution:
      - { node: gw, platform: frr, run: 'configure terminal' }
      - { node: gw, platform: frr, run: 'interface eth1' }
      - { node: gw, platform: frr, run: 'no shutdown' }
  - id: gw-forwarding-off
    apply: { node: gw, set_ip_forwarding: false }
    question: { prompt: Where does the packet die?, choices: [Route lookup on ws1, Forwarding on gw, ARP on fs1], answer: 1 }
    solution:
      - { node: gw, platform: frr, run: 'configure terminal' }
      - { node: gw, platform: frr, run: 'ip forwarding' }
objectives:
  - id: o1
    kind: observation               # graded from runtime events
    text: Look at the routing table on ws1
    assert: { event: command_run, node: ws1, platform: linux, command: ip route }
  - id: o2
    kind: observation
    text: Look at the routing table on gw
    assert: { event: command_run, node: gw, platform: frr, command: show ip route }
  - id: o3
    kind: question                  # prompt and answer come from the active fault
    from_fault: true
  - id: o4
    kind: state
    text: ws1 can reach fs1
    assert: { reachable: { from: ws1, to: 10.0.2.20, proto: icmp } }
hints:
  - level: 1
    text: What does ws1 know about networks other than its own?
  - level: 2
    text: Compare the route table on ws1 with what gw is connected to.
  - level: 3
    text: Anything off 10.0.1.0/24 needs a next hop that is alive and forwarding.
walkthrough: |
  Your own words go here.
rubric:
  postmortem:
    - Names the root cause for the fault that was active
    - Cites evidence from command output
    - Proposes a prevention (DHCP option, config management, monitoring)
```

Objective kinds: **state** (predicate over simulated network or system state), **observation** (a runtime event occurred, such as a command run on a node in a given driver), **question** (multiple choice with a 0-based answer key). Events record the canonical command after abbreviation expansion, so in `vtysh` `show ip route` and `sh ip ro` are the same event. Nothing is graded by matching typed text.

Every FRR command in this example must be confirmed against the pinned release before the fixture lands.

## Blueprint file: `content/blueprints/bp-helpdesk-to-netadmin.yaml`

A blueprint is your own objective list, matched to concepts by tag. Write it in your own words; do not paste a vendor’s objective text.

```yaml
id: bp-helpdesk-to-netadmin
title: Help desk to junior network admin
items:
  - { id: bp-1, title: Addressing and subnetting, weight: 2, tags: [blueprint:addressing] }
  - { id: bp-2, title: Troubleshooting a LAN, weight: 3, tags: [blueprint:core, blueprint:lan] }
```

## Plan file (generated, hand-editable): `plans/plan-homelab.yaml`

```yaml
id: plan-homelab
goal: bp-helpdesk-to-netadmin
hours_per_week: 6
start: 2026-11-30
deadline: 2027-03-15
review_reserve: 0.25
weeks:
  - week: 1
    items:
      - { node: lnx-shell-basics, kind: write, minutes: 90, why: 'prerequisite of lnx-pipes-redirects' }
      - { node: lnx-shell-basics, kind: cards, minutes: 30, why: 'cards come right after writing' }
```
