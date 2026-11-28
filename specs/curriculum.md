# Curriculum order and study plans

The learning order and the plan builder. The graph below is a starting suggestion for your concept IDs. You write the content; you can add, rename, split, or reorder nodes. The validator checks the graph stays acyclic.

## Ordering rules

1. **Mental model before mechanism.** Sketch the whole packet journey first, then fill in each hop.
2. **Observe before you configure.** Read `ip addr`, `ip route`, `ss`, `show ip route` output before changing anything.
3. **Two tracks, interleaved.** NET and LNX alternate, because a router is a Linux box and each track gives the other something to practice on. The router OS track (RTR) attaches to NET concepts.
4. **Every stage ends with a lab and a gate.**
5. **Break it before moving on.** For each concept, cause the failure on purpose.
6. **Spiral.** Revisit with more depth later, such as ARP in stage 1 and ARP spoofing in hardening.
7. **Troubleshooting method is practiced in every lab,** not taught once and forgotten.

**Stage gate (configurable):** at least 70 percent of the stage’s nodes at mastery 0.7 or higher, every stage lab completed, and teach-back done for at least half of the nodes.

Naming: `net-`, `lnx-`, `tsh-`, and `rtr-` prefixes. Pacing in weeks assumes about 6 hours per week and is a rough estimate, replaced by your logged times as you go.

## Stage 0: Soundcheck (week 1)

- `lnx-shell-basics`: navigate an unfamiliar server (man, ls, cd, tab completion)
- `lnx-pipes-redirects` (needs shell-basics): cut a noisy log down to the one line that matters
- `tsh-method`: observe, hypothesize, test, record. Stop guessing
- `net-packet-journey`: a rough sketch of what happens when you run curl on a hostname. Revisited in stages 2 and 3

## Stage 1: The Local Network (weeks 2 to 5)

**NET**

- `net-osi-as-debug-map` (needs packet-journey): which layer do I check next
- `net-ethernet-mac` (needs osi-as-debug-map): what a frame is and who it is addressed to
- `net-ipv4-addressing` (needs osi-as-debug-map): addresses, private ranges, what a host needs to talk
- `net-cidr-subnet-masks` (needs ipv4-addressing): is that host on my subnet
- `net-subnetting-math` (needs cidr): carve a /24 into four segments you can defend
- `net-arp` (needs ethernet-mac, ipv4-addressing): how IP finds a MAC, reading the neighbor table
- `net-default-gateway` (needs cidr, arp): why off-subnet traffic goes elsewhere
- `net-icmp-ping` (needs ipv4-addressing): what ping proves and what it does not

**LNX**

- `lnx-ip-tool` (needs shell-basics, ipv4-addressing): addr, link, route, neigh
- `lnx-files-permissions` (needs shell-basics)
- `lnx-processes-signals` (needs shell-basics)
- `lnx-text-tools` (needs pipes-redirects): grep, sed, awk, cut, sort, uniq on real command output

**Labs:** Dead Air, Twin Peaks, Wrong Side of the Tracks, Cut Cable, Permission Denied, Unsaved, Wrong Interface.

## Stage 2: Getting Off the LAN (weeks 6 to 10)

**NET**

- `net-switching-mac-table` (needs ethernet-mac)
- `net-vlans` (needs switching-mac-table, cidr)
- `net-routing-table` (needs default-gateway): longest-prefix match
- `net-static-routes` (needs routing-table)
- `net-ttl-traceroute` (needs routing-table, icmp-ping)
- `net-nat-pat` (needs routing-table): masquerade and port forwards
- `net-dhcp` (needs arp, ipv4-addressing): DORA, leases, what 169.254 means

**LNX**

- `lnx-users-sudo` (needs files-permissions)
- `lnx-packages` (needs shell-basics)
- `lnx-systemd-units` (needs processes-signals)
- `lnx-logs-journald` (needs systemd-units)

**Labs:** Black Hole, VLAN Fence, Hall of Mirrors, Lease Expired, Won’t Start, Trunk Trouble.

## Stage 3: Names and Transport (weeks 11 to 16)

**NET**

- `net-dns-resolution` (needs ipv4-addressing, icmp-ping): name versus address failures
- `net-dns-records-ttl` (needs dns-resolution)
- `net-udp-vs-tcp` (needs ipv4-addressing)
- `net-tcp-handshake-states` (needs udp-vs-tcp)
- `net-ports-sockets` (needs tcp-handshake-states, lnx-processes-signals)
- `net-http-basics` (needs tcp-handshake-states, dns-resolution)
- `net-tls-basics` (needs http-basics)

**LNX**

- `lnx-ssh-keys` (needs users-sudo, files-permissions)
- `lnx-curl-nc-tools` (needs http-basics)
- `lnx-cron` (needs systemd-units)

**Labs:** Static, Ghost Service, Handshake, Cert Rot, Split-Brain DNS, Locked Out, Cron Silence.

## Stage 4: Defense and Reach (weeks 17 to 22)

- `net-stateful-firewalls` (needs tcp-handshake-states, nat-pat)
- `lnx-nftables` (needs stateful-firewalls, lnx-ip-tool)
- `net-mtu-fragmentation` (needs icmp-ping, tcp-handshake-states)
- `net-vpn-wireguard` (needs routing-table, stateful-firewalls)
- `net-ssh-tunnels` (needs ssh-keys, ports-sockets)
- `lnx-storage-fs` (needs shell-basics)
- `lnx-hardening` (needs users-sudo, ssh-keys, lnx-nftables)

**Labs:** Door Slam, MTU Cliff, Tunnel Vision, Disk Full.

## Stage 5: Scale and Observability (weeks 23 to 30)

- `net-ipv6-basics` (needs ipv4-addressing, icmp-ping)
- `net-stp-loops` (needs switching-mac-table)
- `net-ospf-basics` (needs static-routes)
- `net-bgp-basics` (needs ospf-basics)
- `net-load-balancing` (needs http-basics, tcp-handshake-states)
- `lnx-netns-veth` (needs lnx-ip-tool, routing-table): build your own lab with network namespaces
- `lnx-docker-networking` (needs netns-veth)
- `net-capture-analysis` (needs tls-basics, dns-records-ttl, tcp-handshake-states)
- `net-monitoring` (needs ports-sockets, capture-analysis)
- `lnx-perf-triage` (needs processes-signals, storage-fs)

**Labs:** Loop, Dual Stack, Peering, Runaway.

## Stage 6: Capstones (weeks 31 to 34)

- A multi-fault lab (Friday 4:55 PM), a network design review written as a teach-back, a runbook for a failure class of your choice, and teaching one topic to another person.

That is about 54 vendor-neutral and Linux concepts, plus the router OS track below. If you only want one track, the plan builder pulls in the other track’s prerequisites automatically.

## Router OS track and platform views

The router OS track holds concepts about operating a router's own CLI and configuration, with the prefix `rtr-`. The concepts are written vendor-neutral. In the initial build their platform views are for FRR (`vtysh` on Debian 13).

- `rtr-cli-modes` (needs packet-journey): exec and configuration modes. The prompt tells you where you are. Abbreviations and context help
- `rtr-config-lifecycle` (needs rtr-cli-modes): running versus saved configuration, saving, restarting, why unsaved work disappears
- `rtr-interfaces` (needs rtr-cli-modes, net-ipv4-addressing): interface naming, addressing, shutdown, reading interface state

**Where they sit:** all three in stage 1.

**Parked until the IOS platform:** `ios-vlans-trunks`, `ios-ssh-access`, `ios-acls`. On an FRR router, VLANs belong to the Linux bridge, SSH to sshd, and packet filtering to nftables, so those topics are covered by Linux concepts and views.

**FRR platform views written in the initial build** (each is a second file next to the neutral concept):

- **Stage 1:** net-ipv4-addressing, net-default-gateway, net-icmp-ping
- **Stage 2:** net-routing-table, net-static-routes, net-ttl-traceroute
- **Stage 5:** net-ospf-basics, net-bgp-basics, net-ipv6-basics (scripted labs, see `labs.md`)

Switching, VLAN, NAT, DHCP, DNS client, firewall, and MTU concepts get Linux views in the initial build and IOS views when that platform arrives.

Write the neutral concept first, the Linux view and FRR view second. IOS, Junos, and FortiOS views get added to the same concepts later without changing them.

# Setlist: the custom study plan builder

A setlist is an ordered, scheduled plan generated from the concept graph and your constraints. It is advice, never a lock. You can edit the YAML by hand.

## Inputs

- **Goal:** a blueprint, a set of tags, a track, or a hand-picked list of concepts.
- **Hours per week** and optional **deadline**.
- **Diagnostic results** (optional): starting mastery estimates from authored cards.
- **Lab ratio:** slider from reading-heavy to lab-heavy.
- **Review reserve:** fraction of weekly time held for spaced repetition (default 0.25).

**Platforms:** the enabled platforms (initial build: Linux and FRR) decide which platform views become plan items.

## Per-concept workflow

Every concept becomes up to five plan items, because you are learning by teaching:

1. **Research:** read primary sources, run commands, take notes.
2. **Write:** author the concept file.
3. **Cards:** author the cards.
4. **Lab:** run the linked lab (or, early on, build a tiny one by hand).
5. **Teach-back:** one to two days after step 2, write the explanation without notes and self-score.

**Definition of done for a concept:** status published, passing CNT-05, one lab run or an explicit “no lab” reason, and a first teach-back scored.

**Platform views.** For each enabled platform that has a view for the concept, the plan adds one item to write that view, right after the Write item. The lab run uses that platform’s driver.

## Algorithm

1. **Resolve targets.** Collect concepts matching the goal, then add the full prerequisite closure.
2. **Subtract what you know.** Remove concepts at or above the skip threshold (default mastery 0.8). They remain as satisfied prerequisites.
3. **Order.** Topological sort. Tie-break by stage, then by shortest estimated time, then alternate NET and LNX when both have available concepts.
4. **Cost.** Use each concept’s `est_minutes` multiplied by your pace factor (starts at 1.0, recalibrates from logged actual time).
5. **Pack weeks.** Weekly budget is hours times 60, minus the review reserve. Fill greedily in order. Place a lab in the same week as the last concept of its cluster or the next one. Place teach-back 1 to 2 days after writing.
6. **Insert gates** at the end of each stage.
7. **Explain.** Each item gets a `why` field, such as “needed by net-nat-pat” or “matches blueprint item bp-2”.
8. **Output** `plan.yaml`.

## Replanning

Each week, compare done versus planned. If completion falls below 70 percent, offer three choices: extend the deadline, trim items tagged stretch, or raise weekly hours. Never drop items silently. Replanning keeps completed items and reschedules the rest from current state.

## Starter presets

- **Help desk to junior net admin:** stages 0 to 3, about 6 hours per week, roughly 16 weeks.
- **Homelab operator:** stage 0, stage 1, DHCP and NAT from stage 2, stage 3, WireGuard, firewalls and hardening from stage 4, then netns and Docker networking.
- **Linux-first:** every LNX concept plus the NET concepts they require.
- **Router-focused:** the router OS track plus the NET concepts it requires, with FRR platform views and router labs.
- **Blueprint-shaped:** you write your own objective list and the planner builds backward from it.
