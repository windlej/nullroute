import { z } from 'zod';
import { SchemaPlatform } from './platform.ts';

export const CardType = z.enum(['recall', 'predict-output', 'troubleshoot']);
export const CardPlatform = z.union([z.literal('any'), SchemaPlatform]);

export const CardSchema = z
  .strictObject({
    id: z.string().min(1),
    fixture: z.boolean().optional(),
    concept: z.string().min(1),
    platform: CardPlatform.default('any'),
    type: CardType,
    front: z.string().optional(),
    back: z.string().optional(),
    snippet: z.strictObject({ lang: z.string(), content: z.string() }).optional(),
    steps: z.array(z.strictObject({ prompt: z.string().min(1), reveal: z.string().min(1) })).optional(),
    ref: z.string().optional(),
  })
  .superRefine((c, ctx) => {
    if (c.type === 'troubleshoot') {
      if (!c.steps || c.steps.length === 0) ctx.addIssue({ code: 'custom', path: ['steps'], message: 'a troubleshoot card needs steps' });
    } else {
      if (!c.front) ctx.addIssue({ code: 'custom', path: ['front'], message: 'front is required' });
      if (!c.back) ctx.addIssue({ code: 'custom', path: ['back'], message: 'back is required' });
    }
  });
export type Card = z.infer<typeof CardSchema>;
