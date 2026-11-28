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

**IOS platform notes.** In the initial build, every router and switch in these labs runs the IOS driver, and every host and server runs the Linux driver. L04 (Cut Cable) uses an administratively down IOS interface. These labs are IOS-specific additions:

| ID | Title | Stage | Fault | Teaches | Red herring |
| --- | --- | --- | --- | --- | --- |
| IOS01 | Unsaved | 1 | Fix applied but never saved, router reloads and loses it | Running versus startup configuration | Everything works until the reload |
| IOS02 | Wrong Interface | 1 | Address configured on GigabitEthernet0/1 instead of 0/0 | Reading interface state, CLI modes | The command was accepted without error |
| IOS03 | Trunk Trouble | 2 | VLAN missing from the trunk’s allowed list | Trunks, VLAN propagation | Both access ports are in the right VLAN |
| IOS05 | Inside Out | 2 | NAT inside and outside interfaces swapped | NAT roles | The NAT statement itself is correct |
| IOS04 | Implicit Deny | 4 | Missing permit, hidden by the implicit deny at the end of an ACL | ACL order, implicit deny, hit counters | The permit lines you wrote are correct |

## Build the labs in this order

1. **L01 Dead Air** is the vertical slice lab. It needs only route lookup, ARP, ICMP, and IOS tier 1.
2. **L02, L03, L04, IOS01, IOS02** reuse the same engine and add one new rule each.
3. **L08, L10** add multi-hop forwarding and NAT.
4. **L05, L06, L13** add DNS, services, and the TCP connect model.
5. **L07, L12, L17, IOS04** add firewall rules, ACLs, MTU, and tunnel interfaces.
6. **Linux labs** need the virtual filesystem and process model. Schedule them after the network engine is stable.

## Simulator command tiers

This is the documented supported list (constitution rule 3). It ships as `docs/supported-commands.md` and is also served in-app at `/help/supported`. The reference distro, IOS release, and tool versions are pinned in that file.

### Linux driver

- **Tier 1 (vertical slice):** `ip addr`, `ip link` (show, set up or down), `ip route` (show, add, del), `ip neigh`, `ping -c N`, `hostname`, `echo`, `cat` (virtual files), `ls`, `pwd`, `clear`, `help`.
- **Tier 2:** `traceroute`, `ss -tuln` (and `-p`), `curl` (status, `-I`, basic `-v`), `dig` and `nslookup` (A, AAAA, CNAME, `@server`), `systemctl` (status, start, stop, restart), `journalctl -u` (authored log lines), `nc -zv`, `arp -n`, and pipes into `grep`, `head`, `tail`, `wc`, `sort`, `uniq`.
- **Tier 3:** `ip addr add` and `del`, `sysctl net.ipv4.ip_forward`, `nft list ruleset` and simple rule add or delete, `tcpdump -n` (generated from the packet event log, with host, port, and protocol filters), `chmod`, `chown`, `ls -l`, `id`, `umask`, `stat`, `df`, `du`, `ps`, `top` (authored process list), `kill`, `crontab -l`.
- **Out of scope:** shell scripting, interactive editors, arbitrary protocols, anything that needs a real kernel. Config edits use `echo ... >` and a small built-in `edit` command.

Unsupported commands and flags print one clear line, for example `nullroute: ip: option 'xfrm' is not simulated (see /help/supported)`. They never print invented output.

**Fidelity rule.** For each supported command, you run the real command on a real Linux VM, save the output to `tests/golden/`, and the simulator’s output must match it for the same state. That is also how you research: the golden file is your evidence.

### IOS driver

The reference release is pinned in `docs/supported-commands.md`, and golden output is captured from that release because syntax and output differ between releases. Packet Tracer approximates IOS and is not a reliable golden source.

- **Tier 1 (vertical slice):** mode commands (`enable`, `disable`, `configure terminal`, `interface`, `exit`, `end`); `show ip interface brief`, `show ip route`, `show running-config`, `show arp`; `ip address`, `shutdown` and `no shutdown`, `ip route`, `hostname`, `description`; `copy running-config startup-config` and `write memory`; `ping`; unambiguous abbreviations.
- **Tier 2:** `show vlan brief`, `show mac address-table`, `show interfaces trunk`, `vlan`, `switchport mode`, `switchport access vlan`, `switchport trunk allowed vlan`; `traceroute`; `ip nat inside`, `ip nat outside`, `ip nat inside source`, `show ip nat translations`; `show startup-config`, `reload`, `show version` (authored); `ip dhcp pool` basics.
- **Tier 3:** `access-list`, `ip access-list extended`, `ip access-group`, `show access-lists` with hit counters; `ip name-server`, `ip domain-name`; SSH configuration; `show ip protocols`.
- **Out of scope:** `debug`, scripting (EEM, Tcl), and context help beyond a listed set of commands.

Invalid input prints the IOS messages (`% Invalid input detected at '^' marker.`, `% Incomplete command.`, `% Ambiguous command:`). A command that is valid on IOS but not simulated prints a not-simulated line instead.

**Golden files.** Each golden file carries a header with `status: verified` or `status: unverified`, the release it came from, and the capture date. Unverified files are synthetic and are listed in every drift review until you replace them with captured output. A free capture source is Cisco Modeling Labs Free (check its license terms first); see `risks.md`.
