import { z } from 'zod';
import { NodeType } from './platform.ts';

const Pos = { x: z.number(), y: z.number(), z: z.number() };

/** graph.json: node positions come from the build-time layout (MAP-01). */
export const GraphSchema = z.strictObject({
  schemaVersion: z.literal(1),
  hash: z.string().min(1),
  domains: z.array(z.strictObject({ id: z.string(), ...Pos })),
  nodes: z.array(z.strictObject({
    id: z.string(), domain: z.string(), stage: z.number().int(), node_type: NodeType, ...Pos,
  })),
  links: z.array(z.strictObject({ from: z.string(), to: z.string() })),
});
export type Graph = z.infer<typeof GraphSchema>;
