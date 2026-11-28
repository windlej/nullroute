import { z } from 'zod';
import { NodeType } from './platform.ts';

export const DomainSchema = z.strictObject({
  id: z.string().min(1),
  title: z.string().min(1),
  default_node_type: NodeType,
});

export const DomainListSchema = z.strictObject({
  fixture: z.boolean().optional(),
  domains: z.array(DomainSchema).min(1),
});
export type DomainList = z.infer<typeof DomainListSchema>;
