/** The one-line message for a command or option the simulator does not run (LAB-02). Simulator output, so it is not in strings.ts. */
export function notSimulated(command: string, what = 'command'): string {
  return `nullroute: ${command}: ${what} is not simulated (see /help/supported)`;
}
