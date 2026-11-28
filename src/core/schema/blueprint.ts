import { z } from 'zod';

export const BlueprintSchema = z.strictObject({
  id: z.string().min(1),
  title: z.string().min(1),
  items: z.array(z.strictObject({
    id: z.string().min(1),
    title: z.string().min(1),
    weight: z.number().positive(),
    tags: z.array(z.string()),
  })).min(1),
});
export type Blueprint = z.infer<typeof BlueprintSchema>;
