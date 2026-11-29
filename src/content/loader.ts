import { BundleSchema, GraphSchema, type Bundle, type Graph } from '../core/schema/index.ts';

let bundleP: Promise<Bundle> | null = null;
let graphP: Promise<Graph> | null = null;

async function get(url: string): Promise<unknown> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res.json();
}

/** Loads the compiled bundle from this site's origin (DAT-03). */
export function loadBundle(url = '/content.json'): Promise<Bundle> {
  bundleP ??= get(url).then((j) => BundleSchema.parse(j));
  bundleP.catch(() => { bundleP = null; });
  return bundleP;
}

export function loadGraph(url = '/graph.json'): Promise<Graph> {
  graphP ??= get(url).then((j) => GraphSchema.parse(j));
  graphP.catch(() => { graphP = null; });
  return graphP;
}
