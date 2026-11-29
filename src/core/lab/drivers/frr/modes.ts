// vtysh modes and prompts (PLT-04a). Prompt text is unverified until captured on the pinned release (CL-052).
export type Mode = 'exec' | 'config' | 'config-if';

const SUFFIX: Record<Mode, string> = { exec: '#', config: '(config)#', 'config-if': '(config-if)#' };

export function promptFor(mode: Mode, hostname: string): string {
  return `${hostname}${SUFFIX[mode]} `;
}

/** The mode `exit` moves to, or null when `exit` leaves vtysh. */
export function parentMode(mode: Mode): Mode | null {
  return mode === 'config-if' ? 'config' : mode === 'config' ? 'exec' : null;
}

export const isConfigMode = (mode: Mode): boolean => mode !== 'exec';
