// Hash router (T54a). Views are addressed by hash so the site stays static.
export type Route =
  | { view: 'grid' } | { view: 'review'; concept?: string } | { view: 'dashboard' } | { view: 'outages' }
  | { view: 'settings' } | { view: 'concept'; id: string } | { view: 'teachback'; id: string }
  | { view: 'lab'; id: string } | { view: 'supported' } | { view: 'labs' };

const dec = (s: string) => decodeURIComponent(s);

export function parseRoute(hash: string): Route {
  let m: RegExpExecArray | null;
  if ((m = /^#\/concept\/(.+)$/.exec(hash))) return { view: 'concept', id: dec(m[1]!) };
  if ((m = /^#\/lab\/(.+)$/.exec(hash))) return { view: 'lab', id: dec(m[1]!) };
  if ((m = /^#\/teachback\/(.+)$/.exec(hash))) return { view: 'teachback', id: dec(m[1]!) };
  if ((m = /^#\/review\/(.+)$/.exec(hash))) return { view: 'review', concept: dec(m[1]!) };
  if (hash === '#/review') return { view: 'review' };
  if (hash === '#/dashboard') return { view: 'dashboard' };
  if (hash === '#/outages') return { view: 'outages' };
  if (hash === '#/labs') return { view: 'labs' };
  if (hash === '#/help/supported') return { view: 'supported' };
  if (hash === '#/settings') return { view: 'settings' };
  return { view: 'grid' };
}

/** Top-level views that reopen on the next visit (VOX-01a). Detail pages do not. */
export const RESUMABLE = /^#\/(grid|review|dashboard|outages|settings)$/;

/** True for an address with no view in it: the site root. */
export const isRoot = (hash: string): boolean => hash === '' || hash === '#' || hash === '#/';
