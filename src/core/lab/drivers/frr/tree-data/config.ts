// status: unverified. Synthetic keyword list for vtysh global configuration mode (CL-052, CL-069).
// Release: frr PLACEHOLDER-frr-version (Debian 13). Capture date: placeholder. Replace with a captured tree.
export const meta = { status: 'unverified', release: 'frr PLACEHOLDER-frr-version (Debian 13)', captureDate: 'PLACEHOLDER-capture-date' } as const;

export const spec = `
exit *
end *
do <LINE>
hostname <WORD> *
no hostname <WORD>
interface <IFNAME> *
no interface <IFNAME>
ip route <A.B.C.D/M> <A.B.C.D> *
ip route <A.B.C.D/M> <IFNAME> *
ip forwarding *
ip protocol
no ip route <A.B.C.D/M> <A.B.C.D> *
no ip route <A.B.C.D/M> <IFNAME> *
no ip forwarding *
router ospf
router bgp <NUM>
no router ospf
log syslog
log file <WORD>
service integrated-vtysh-config
line vty
password <WORD>
banner motd
write memory
`;
