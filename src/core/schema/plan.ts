import { z } from 'zod';

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'a YYYY-MM-DD string');

export const PlanItemKind = z.enum(['write', 'cards', 'lab', 'teachback']);

export const PlanSchema = z.strictObject({
  id: z.string().min(1),
  goal: z.string().min(1),
  hours_per_week: z.number().positive(),
  start: date,
  deadline: date.optional(),
  review_reserve: z.number().min(0).max(1),
  weeks: z.array(z.strictObject({
    week: z.number().int().positive(),
    items: z.array(z.strictObject({
      node: z.string().min(1),
      kind: PlanItemKind,
      minutes: z.number().positive(),
      why: z.string().min(1),
    })),
  })),
});
export type Plan = z.infer<typeof PlanSchema>;
