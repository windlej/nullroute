// Supported-command page state (LAB-14). Reads public/supported.json from this site's origin.
export interface SupportedData {
  status: 'verified' | 'unverified';
  versions: { iproute2: string; iputils: string; frr: string };
  linux: { usage: string; description: string }[];
  frr: { mode: string; commands: string[] }[];
}

export const supported = $state({ status: 'loading' as 'loading' | 'ready' | 'error', data: null as SupportedData | null });

export async function openSupported(): Promise<void> {
  supported.status = 'loading';
  try {
    const res = await fetch('/supported.json');
    if (!res.ok) throw new Error(`supported.json: HTTP ${res.status}`);
    supported.data = (await res.json()) as SupportedData;
    supported.status = 'ready';
  } catch {
    supported.status = 'error';
  }
}
