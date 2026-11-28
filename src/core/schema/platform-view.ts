import { z } from 'zod';
import { ReferenceSchema } from './reference.ts';
import { SchemaPlatform } from './platform.ts';

export const PlatformViewSchema = z.strictObject({
  fixture: z.boolean().optional(),
  concept: z.string().min(1),
  platform: SchemaPlatform,
  release: z.string().min(1),
  modes: z.array(z.string()).optional(),
  references: z.array(ReferenceSchema),
});
export type PlatformView = z.infer<typeof PlatformViewSchema>;
