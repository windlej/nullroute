// vtysh error messages for the pinned release (PLT-04c). Every line here is synthetic and unverified until captured
// from the pinned FRR release on Debian 13 (CL-052); tests/golden/frr/errors.txt holds the same lines.
import { notSimulated } from '../linux/not-simulated.ts';

export const messages = {
  unknown: (line: string): string => `% Unknown command: ${line.trim().split(/\s+/).join(' ')}\n`, // unverified
  incomplete: (): string => '% Command incomplete.\n', // unverified
  ambiguous: (): string => '% Ambiguous command.\n', // unverified
  /** Valid in vtysh, not simulated (LAB-02). Simulator output, not captured. */
  notSimulated: (canonical: string): string => `${notSimulated('vtysh', `command '${canonical}'`)}\n`,
  inconsistent: (): string => '% Inconsistent address and mask\n', // unverified
  noStaticRoute: (): string => "% Can't find static route specified\n", // unverified
  noAddress: (): string => "% Can't find address\n", // unverified
  /** A second address on one interface; the model holds one (LAB-01). Simulator output, not captured. */
  secondaryAddress: (): string => `${notSimulated('vtysh', 'secondary addresses')}\n`,
  noInterface: (name: string): string => `% Interface ${name} not found\n`, // unverified
} as const;
