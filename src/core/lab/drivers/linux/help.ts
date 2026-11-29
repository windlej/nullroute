export interface CommandInfo { usage: string; name: string; description: string }

/** Linux tier 1 (labs.md). The registry that `help` prints and that docs/supported-commands.md will be generated from. */
export const TIER1: CommandInfo[] = [
  { usage: 'ip addr', name: 'ip', description: 'show addresses' },
  { usage: 'ip link', name: 'ip', description: 'show links, set up or down' },
  { usage: 'ip route', name: 'ip', description: 'show, add, or delete routes' },
  { usage: 'ip neigh', name: 'ip', description: 'show the neighbor table' },
  { usage: 'ping -c N', name: 'ping', description: 'send N echo requests' },
  { usage: 'hostname', name: 'hostname', description: 'print the host name' },
  { usage: 'echo', name: 'echo', description: 'print arguments' },
  { usage: 'cat', name: 'cat', description: 'print files' },
  { usage: 'ls', name: 'ls', description: 'list a directory' },
  { usage: 'pwd', name: 'pwd', description: 'print the working directory' },
  { usage: 'clear', name: 'clear', description: 'clear the screen' },
  { usage: 'help', name: 'help', description: 'list supported commands' },
  { usage: 'vtysh', name: 'vtysh', description: 'open the router shell (nodes with routing: frr)' },
];

export function helpText(): string {
  const width = Math.max(...TIER1.map((c) => c.usage.length));
  return [
    'Simulator commands (Linux tier 1):',
    ...TIER1.map((c) => `  ${c.usage.padEnd(width)}  ${c.description}`),
    'Anything else prints a not-simulated line. Pipes and > redirects work.',
    '',
  ].join('\n');
}
