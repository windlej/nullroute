# Labs

You write the story text, hints, walkthroughs, and rubrics. The catalog, fault design, and simulator limits below are the scaffolding.

## Lab design rules

1. **One failure class per lab.** Each lab teaches one way things break and the evidence trail that reveals it.
2. **Five beats:** fault, symptom, evidence, fix, prevention. The postmortem prompt mirrors these.
3. **Built-in red herring.** Every lab has at least one thing that looks wrong but is fine, or looks fine but is not (ping to the gateway works, link light is on, handshake completes).
4. **Graded on end state.** More than one valid fix path is expected. Objectives assert on state, never on the commands used.
5. **Ticket-style story.** A user, a symptom, a deadline. Never a list of instructions.
6. **Small topologies.** At most 8 nodes for the first ten labs.
7. **A fault pool of at least three** per lab for sabotage mode, all solvable with the same objectives plus the fault’s own question.
8. **A solution script** replayed in CI (LAB-06). The validator also checks that the solution only uses commands on the supported list.
9. **Hint ladder:** nudge, direction, near-answer. Never the literal command at level 1 or 2.
10. **Fix then explain.** After the objectives pass, the walkthrough and postmortem unlock.

## Lab catalog

IDs map to the stages in `curriculum.md`. Names are suggestions; rename freely.

| ID | Title | Stage | Fault | Teaches | Red herring |
| --- | --- | --- | --- | --- | --- |
| L01 | Dead Air | 1 | No default route on host | Route lookup, gateway | Pinging the gateway works |
| L02 | Twin Peaks | 1 | Duplicate IP on the LAN | ARP, neighbor table, intermittent failure | It works sometimes |
| L03 | Wrong Side of the Tracks | 1 | Host mask is /16, should be /24 | CIDR, on-link decisions | Local subnet traffic is fine |
| L04 | Cut Cable | 1 | Interface administratively down | Link versus address | IP config looks correct |
| L08 | Black Hole | 2 | Server missing return route | Asymmetric routing, traceroute | Requests arrive, replies never do |
| L09 | VLAN Fence | 2 | Access port in the wrong VLAN | L2 versus L3, VLAN boundaries | Link is up, IP is correct |
| L10 | Hall of Mirrors | 2 | Missing masquerade rule | NAT and PAT | Inside-to-inside works |
| L11 | Lease Expired | 2 | DHCP pool exhausted, host on 169.254 | DHCP, lease behavior | The link is up |
| L05 | Static | 3 | Wrong resolver in resolv.conf | DNS versus IP failures | Ping by IP works |
| L06 | Ghost Service | 3 | Service stopped, or bound to 127.0.0.1 only | Sockets, systemd | Host answers ping |
| L13 | Handshake | 3 | Closed port versus dropped SYN | TCP states, refused versus timeout | Host is reachable |
| L14 | Cert Rot | 3 | Expired certificate or name mismatch | TLS failure modes | TCP connects fine |
| L15 | Split-Brain DNS | 3 | Internal view returns a stale record | Records, TTL, resolver choice | Other names resolve |
| L07 | Door Slam | 4 | DROP rule ahead of ACCEPT, order mistake | Stateful firewalls, rule order | The service is healthy |
| L12 | MTU Cliff | 4 | Tunnel MTU too small, ICMP blocked | Path MTU, fragmentation | Small pings succeed |
| L17 | Tunnel Vision | 4 | WireGuard allowed-ips mismatch | VPN routing | Handshake succeeds |
| L16 | Loop | 5 | Switching loop, broadcast storm | STP | All links are up |
| L18 | Dual Stack | 5 | Missing IPv6 default route | IPv6 basics | IPv4 works |
| L19 | Peering | 5 | OSPF hello or area mismatch | Adjacency | Link is up and pingable |
| L20 | Friday 4:55 PM | 6 | Three chained faults | Everything | Each fix reveals the next fault |
| LX01 | Permission Denied | 1 | Wrong mode, owner, or umask | Permissions | The file exists and is readable by you |
| LX04 | Won’t Start | 2 | Typo in a unit file | systemd, journald | The binary runs by hand |
| LX05 | Locked Out | 3 | Key file mode too open | SSH key rules | The key is the right key |
| LX06 | Cron Silence | 3 | Job relies on an interactive PATH | cron environment | The script works in your shell |
| LX02 | Disk Full | 4 | Deleted file still held open | df versus du, open files | df and du disagree |
| LX03 | Runaway | 5 | CPU-hogging process | ps, top, nice, kill | System is up, just slow |

**Scope notes.** L16 (STP) and L19 (OSPF) need protocol behavior the MVP simulator will not model. Build them as scripted labs: the faults and evidence are authored, and the scene replays them as events. They are V2 candidates.

**Router platform notes.** In the initial build, every router runs Debian 13 with FRR: its shell uses the Linux driver, and `vtysh` uses the FRR driver. Every switch is a Linux bridge with no shell. Every host and server runs the Linux driver. L04 (Cut Cable) uses an interface shut down in `vtysh`. These labs are router OS additions:

| ID | Title | Stage | Fault | Teaches | Red herring |
| --- | --- | --- | --- | --- | --- |
| RTR01 | Unsaved | 1 | Fix applied in `vtysh` but never saved; FRR restarts and loses it (needs PLT-05, V1) | Running versus saved configuration | Everything works until the restart |
| RTR02 | Wrong Interface | 1 | Address configured on eth1 instead of eth0 | Reading interface state, CLI modes | The command was accepted without error |
| LX07 | Trunk Trouble | 2 | VLAN missing from a bridge port's VLAN list (V1) | Bridge VLANs, VLAN propagation | Both access ports are in the right VLAN |

RTR01 and RTR02 were IOS01 and IOS02. LX07 was IOS03, moved to a Linux bridge. **Parked with the IOS platform:** IOS04 Implicit Deny and IOS05 Inside Out, because FRR does no packet filtering or NAT. On Linux, Door Slam (L07) and Hall of Mirrors (L10) cover those failure classes.

## Build the labs in this order

1. **L01 Dead Air** is the vertical slice lab. It needs only route lookup, ARP, ICMP, Linux tier 1, and FRR tier 1.
2. **L02, L03, L04, RTR02** reuse the same engine and add one new rule each. **RTR01** follows once PLT-05 lands (V1).
3. **L08, L10** add multi-hop forwarding and NAT.
4. **L05, L06, L13** add DNS, services, and the TCP connect model.
5. **L07, L12, L17** add firewall rules, MTU, and tunnel interfaces.
6. **Linux labs** (including LX07) need the virtual filesystem, process model, and bridge VLANs. Schedule them after the network engine is stable.

## Simulator command tiers

This is the documented supported list (constitution rule 3). It ships as `docs/supported-commands.md`, generated from the driver command registries, and is also served in-app at `/help/supported`. The reference system is Debian 13. The iproute2, iputils, and FRR versions are those of the Debian 13 packages. You pin them in `docs/pinned-versions.yaml`, and the generated file copies them from there. The agent never guesses a version (CL-052).

### Linux driver

- **Tier 1 (vertical slice):** `ip addr`, `ip link` (show, set up or down), `ip route` (show, add, del), `ip neigh`, `ping -c N`, `hostname`, `echo`, `cat` (virtual files), `ls`, `pwd`, `clear`, `help`, and `vtysh` on a node with `routing: frr`. `help` is simulator-specific: it lists the supported commands and is outside the fidelity rule. `ping` requires `-c N` and an IPv4 address; any other option prints a not-simulated line naming it, and a host name prints the resolver failure line until DNS arrives in tier 2. `ip` options and objects outside the forms listed print a not-simulated line naming the option.
- **Tier 2:** `traceroute`, `ss -tuln` (and `-p`), `curl` (status, `-I`, basic `-v`), `dig` and `nslookup` (A, AAAA, CNAME, `@server`), `systemctl` (status, start, stop, restart, including `restart frr`), `journalctl -u` (authored log lines), `nc -zv`, `arp -n`, and pipes into `grep`, `head`, `tail`, `wc`, `sort`, `uniq`.
- **Tier 3:** `ip addr add` and `del`, `sysctl net.ipv4.ip_forward`, `nft list ruleset` and simple rule add or delete, `bridge vlan` (show, add, del), `tcpdump -n` (generated from the packet event log, with host, port, and protocol filters), `chmod`, `chown`, `ls -l`, `id`, `umask`, `stat`, `df`, `du`, `ps`, `top` (authored process list), `kill`, `crontab -l`.
- **Out of scope:** shell scripting, interactive editors, arbitrary protocols, anything that needs a real kernel. Config edits use `echo ... >` and a small built-in `edit` command.

Unsupported commands and flags print one clear line, for example `nullroute: ip: option 'xfrm' is not simulated (see /help/supported)`. They never print invented output.

**Fidelity rule.** For each supported command, you run the real command on Debian 13, save the output to `tests/golden/`, and the simulator’s output must match it for the same state. That is also how you research: the golden file is your evidence. The simulator prints fixed virtual timings. Golden comparison masks timing fields (RTT values, the rtt min/avg/max/mdev line, and timestamps), so a real capture and a simulator run compare equal. Golden files the agent writes are synthetic and carry `status: unverified` until you replace them with captured output.

### FRR driver

The reference is FRR as packaged in Debian 13, with the version pinned in `docs/supported-commands.md`. Golden output is captured with `vtysh` on Debian 13. A command enters a tier only after it is confirmed in the pinned release; a command the release lacks is removed from the tier, not simulated.

- **Tier 1 (vertical slice):** `vtysh` entry, `exit`, `end`, `configure terminal`, `interface`; `show ip route`, `show interface`, `show running-config`; `ip address`, `shutdown` and `no shutdown`, `ip route` (static routes), `ip forwarding` and `no ip forwarding`, `hostname`, `description`; unambiguous abbreviations. `write memory` is in the keyword tree and prints the not-simulated line until tier 2 (CL-053).
- **Tier 2:** `write memory`, restart behavior through `systemctl restart frr` and the saved configuration (PLT-05), more `show ip route` and `show interface` forms, viewing the saved configuration.
- **Tier 3:** OSPF and BGP configuration and their show commands, for the stage 5 scripted labs.
- **Out of scope:** debug commands, daemons other than zebra, staticd, ospfd, and bgpd, and context help beyond a listed set of commands.

Unknown, incomplete, and ambiguous input print the pinned release's messages exactly as captured. A command that is valid in `vtysh` but not simulated prints a not-simulated line instead. The keyword tree and the message files are captured data like golden files: agent-written versions carry `status: unverified` until you replace them with captured ones.

### IOS driver (roadmap)

PLT-07. When it is built, the reference is an IOSv release pinned in `docs/supported-commands.md`, captured from real IOSv (Cisco Modeling Labs Free is one no-cost source; check its image license terms before committing captured output). Packet Tracer approximates IOS and is not a reliable golden source.

**Golden files.** Each golden file carries a header with `status: verified` or `status: unverified`, the release it came from, and the capture date. Unverified files are synthetic and are listed in every drift review until you replace them with captured output.
