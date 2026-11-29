// Remembers the last top-level view (VOX-01a, CL-034 `lastView` setting).
import { getDb } from './settings.svelte.ts';
import { settingsRepo } from '../../data/repositories/settings.ts';
import { RESUMABLE, isRoot } from '../router.ts';

/** Where to start: the stored view when the address is the site root, else the address as given. */
export async function resolveStart(hash: string): Promise<string> {
  if (!isRoot(hash)) return hash;
  try {
    const last = await settingsRepo(getDb()).get<string>('lastView', '#/grid');
    return RESUMABLE.test(last) ? last : '#/grid';
  } catch {
    return '#/grid';
  }
}

export function rememberView(hash: string): void {
  if (!RESUMABLE.test(hash)) return;
  void settingsRepo(getDb()).set('lastView', hash).catch(() => undefined);
}
