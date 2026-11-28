import { z } from 'zod';
import { ReferenceSchema } from './reference.ts';
import { SchemaPlatform } from './platform.ts';

export const Track = z.enum(['NET', 'LNX', 'TSH', 'RTR']);

/**
 * Strict: a concept has no command, output, or quirk fields (CNT-05a).
 * Commands and output belong in platform views.
 */
export const ConceptSchema = z.strictObject({
  fixture: z.boolean().optional(),
  id: z.string().min(1),
  title: z.string().min(1),
  domain: z.string().min(1),
  track: Track,
  stage: z.number().int().min(0),
  prerequisites: z.array(z.string()),
  tags: z.array(z.string()),
  difficulty: z.number().int().min(1).max(5),
  status: z.enum(['draft', 'review', 'published']),
  platforms: z.array(SchemaPlatform),
  est_minutes: z.strictObject({
    write: z.number().nonnegative(),
    cards: z.number().nonnegative(),
    lab: z.number().nonnegative(),
    teachback: z.number().nonnegative(),
  }),
  why_it_matters: z.string().optional(),
  references: z.array(ReferenceSchema),
  open_questions: z.array(z.string()),
  rubric: z
    .strictObject({
      key_points: z.array(z.string()),
      misconceptions: z.array(z.string()),
    })
    .optional(),
});
export type Concept = z.infer<typeof ConceptSchema>;
