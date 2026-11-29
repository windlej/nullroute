// status: unverified. Synthetic keyword list for vtysh exec mode, written without a capture (CL-052, CL-069).
// Release: frr PLACEHOLDER-frr-version (Debian 13). Capture date: placeholder. Replace with a captured tree.
export const meta = { status: 'unverified', release: 'frr PLACEHOLDER-frr-version (Debian 13)', captureDate: 'PLACEHOLDER-capture-date' } as const;

export const spec = `
configure terminal *
configure
enable
disable
exit *
quit
clear ip route
clear ip bgp
copy running-config startup-config
list
ping <WORD>
traceroute <WORD>
ssh <WORD>
start-shell
terminal length <NUM>
show version
show hostname
show logging
show history
show startup-config
show running-config *
show interface *
show interface brief
show interface <IFNAME> *
show ip route *
show ip route <A.B.C.D/M>
show ip forwarding
show ip ospf
show ip ospf neighbor
show ip ospf interface
show ip protocols
show ip bgp
show ipv6 route
show ipv6 forwarding
show bgp summary
show bgp
show isis summary
show zebra
write memory
write terminal
write file
write
debug zebra events
undebug all
`;
