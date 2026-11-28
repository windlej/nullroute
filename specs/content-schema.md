# Content schemas

All files are plain text in git. Zod schemas in the repo are the source of truth; these examples are the human-readable form. Everything below is **example content** and would live in `/fixtures`. Reference URLs marked as placeholders use example.com.

## Concept file: `content/concepts/net-default-gateway.md`

```yaml
---
id: net-default-gateway
title: Default gateway
domain: routing
track: NET            # NET | LNX | TSH | IOS
stage: 1
prerequisites: [net-cidr-subnet-masks, net-arp]
tags: [routing, troubleshooting, blueprint:core]
difficulty: 1         # 1 to 5
status: draft         # draft | review | published
platforms: [linux, ios]   # platform views that exist for this concept
est_minutes: { write: 90, cards: 30, lab: 20, teachback: 15 }
why_it_matters: One or two sentences, in your own words.
references:
  - type: rfc           # rfc | standard | man | vendor | book | other
    id: 1122            # required for type rfc, must appear in the url
    title: Requirements for Internet Hosts - Communication Layers
    section: '3.3.1'
    url: 'https://www.rfc-editor.org/rfc/rfc1122#section-3.3.1'
    role: primary       # primary | reference | further
    verified: 2026-11-27
  - type: man
    title: ip-route(8)
    url: 'https://man7.org/linux/man-pages/man8/ip-route.8.html'
    role: reference
    verified: 2026-11-27
open_questions: []    # things you still need to verify
labs: [lab-dead-air]
rubric:
  key_points:
    - Off-subnet traffic is sent to the gateway's MAC, not the destination's
    - Explains what happens when no default route exists
  misconceptions:
    - The gateway IP goes in the packet's destination field
---
```

The body is Markdown with four required H2 sections: **Use it**, **Break it**, **Fix it**, and an optional **Go deeper**. A published concept needs all three of the first. The concept body stays vendor-neutral. Commands and output belong in platform views.

## Platform view file: `content/platforms/ios/net-default-gateway.md`

One file per concept per platform. Files for `junos` and `fortios` use the same format and stay hidden until those platforms are enabled.

```yaml
---
concept: net-default-gateway
platform: ios                  # linux | ios | junos | fortios
release: IOS XE 17.x           # pin the release your output comes from
modes: [privileged-exec, global-config]
references:
  - type: vendor
    title: Title of the vendor documentation page
    url: 'https://example.com/replace-with-the-real-page'   # placeholder
    role: primary
    release: IOS XE 17.x
    verified: 2026-11-27
---
```

The body uses four H2 sections: **Show it** (for example `show ip route`, `show ip interface brief`), **Configure it** (`ip route 0.0.0.0 0.0.0.0` followed by a next hop on a router, `ip default-gateway` on a Layer 2 switch), **Break it**, and **Fix it**.

## References and documentation links

Concepts, platform views, and labs can all carry references. Each reference has a type, title, https URL, role, and verified date. RFC entries add `id` and `section`. Vendor entries can add `release`.

- **primary:** the source your explanation rests on. A published concept needs at least one.
- **reference:** lookups you expect to reuse, such as man pages, command references, and configuration guides.
- **further:** optional reading.

The lesson page shows one References panel that merges the concept’s references with those of each enabled platform view, grouped by role. A card can point to one entry with `ref`, which appears as a Source link after the answer is revealed. Only titles and URLs are stored, never documentation text.

## Card file: `content/cards/net-default-gateway.yaml`

```yaml
- id: card-gw-001
  concept: net-default-gateway
  platform: linux          # any | linux | ios (default any)
  type: predict-output     # recall | predict-output | troubleshoot
  front: |
    Host 10.0.1.50/24 pings 10.0.2.20. ip route shows only
    10.0.1.0/24 dev eth0. What does ping report, and why?
  back: |
    Network is unreachable. No route matches 10.0.2.20, so the
    kernel never sends a packet.
  snippet: { lang: text, content: 'ping: connect: Network is unreachable' }
  ref: 1                   # optional: index into the concept's references, shown as Source

- id: card-gw-002
  concept: net-default-gateway
  platform: ios
  type: predict-output
  front: |
    show ip route on a router lists only connected and local routes
    for 10.0.1.0/24 and 10.0.2.0/24. A packet arrives for 10.0.3.9.
    What does the router do?
  back: |
    It drops the packet and sends an ICMP destination unreachable to
    the sender. No route matches and the gateway of last resort is not set.

- id: card-gw-003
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

```yaml
id: lab-dead-air
title: Dead Air
stage: 1
difficulty: 1
estimated_minutes: 20
concepts: [net-default-gateway, net-arp, net-ipv4-addressing]
platforms: [linux, ios]
references:
  - type: rfc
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
        - { name: eth0, ip: 10.0.1.50/24, link: sw1 }
      routes: []                      # the fault: no default route
    - id: sw1
      type: switch
      os: ios
      hostname: SW1
    - id: gw
      type: router
      os: ios
      hostname: GW1
      shell: true
      ip_routing: true
      interfaces:
        - { name: GigabitEthernet0/0, ip: 10.0.1.1/24, link: sw1, admin: up }
        - { name: GigabitEthernet0/1, ip: 10.0.2.1/24, link: sw2, admin: up }
    - id: sw2
      type: switch
      os: ios
      hostname: SW2
    - id: fs1
      type: server
      os: linux
      interfaces:
        - { name: eth0, ip: 10.0.2.20/24, gateway: 10.0.2.1, link: sw2 }
      services:
        - { port: 445, proto: tcp, state: listening }
fault_pool:                          # used by sabotage mode; each fault has its own question
  - id: no-default-route
    apply: { node: ws1, remove_route: default }
    question: { prompt: What fails first for ws1?, choices: [ARP for the server, Route lookup for 10.0.2.20, TCP handshake], answer: 1 }
  - id: wrong-gateway
    apply: { node: ws1, set_route: { dst: default, via: 10.0.1.99 } }
    question: { prompt: What fails first for ws1?, choices: [Route lookup, ARP for 10.0.1.99, TCP handshake], answer: 1 }
  - id: gw-iface-shutdown
    apply: { node: gw, set_interface_admin: { name: GigabitEthernet0/1, admin: down } }
    question: { prompt: Where does the packet die?, choices: [Route lookup on ws1, Route lookup on gw, ARP on ws1], answer: 1 }
  - id: gw-routing-off
    apply: { node: gw, set_ip_routing: false }
    question: { prompt: Where does the packet die?, choices: [Route lookup on ws1, Forwarding on gw, ARP on fs1], answer: 1 }
objectives:
  - id: o1
    kind: observation               # graded from runtime events
    text: Look at the routing table on ws1
    assert: { event: command_run, node: ws1, command: ip route }
  - id: o2
    kind: observation
    text: Check interface state on gw
    assert: { event: command_run, node: gw, command: show ip interface brief }
  - id: o3
    kind: question                  # prompt and answer come from the active fault
    from_fault: true
  - id: o4
    kind: state
    text: ws1 can reach fs1 on tcp/445
    assert: { reachable: { from: ws1, to: 10.0.2.20, proto: tcp, port: 445 } }
hints:
  - level: 1
    text: What does ws1 know about networks other than its own?
  - level: 2
    text: Compare the route table on ws1 with what gw is connected to.
  - level: 3
    text: Anything off 10.0.1.0/24 needs a next hop that is alive and forwarding.
solution:                            # replayed in CI against the default fault
  commands:
    - { node: ws1, run: 'ip route add default via 10.0.1.1' }
  walkthrough: |
    Your own words go here.
rubric:
  postmortem:
    - Names the root cause for the fault that was active
    - Cites evidence from command output
    - Proposes a prevention (DHCP option, config management, monitoring)
```

Objective kinds: **state** (predicate over simulated network or system state), **observation** (a runtime event occurred, such as a command run on a node), **question** (multiple choice with an answer key). Events record the canonical command after abbreviation expansion, so show ip route and sh ip ro are the same event. Nothing is graded by matching typed text.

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
