// status: unverified. Synthetic keyword list for vtysh interface configuration mode (CL-052, CL-069).
// Release: frr PLACEHOLDER-frr-version (Debian 13). Capture date: placeholder. Replace with a captured tree.
export const meta = { status: 'unverified', release: 'frr PLACEHOLDER-frr-version (Debian 13)', captureDate: 'PLACEHOLDER-capture-date' } as const;

export const spec = `
exit *
end *
do <LINE>
ip address <A.B.C.D/M> *
no ip address <A.B.C.D/M> *
ip ospf area <WORD>
shutdown *
no shutdown *
description <LINE> *
no description
bandwidth <NUM>
link-detect
mtu <NUM>
`;
