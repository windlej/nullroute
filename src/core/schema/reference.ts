import { z } from 'zod';

export const ReferenceType = z.enum(['rfc', 'standard', 'man', 'vendor', 'book', 'other']);
export const ReferenceRole = z.enum(['primary', 'reference', 'further']);

/** A linked reference. Titles and URLs only, never documentation text (REF-01). */
export const ReferenceSchema = z
  .strictObject({
    key: z.string().min(1),
    type: ReferenceType,
    id: z.number().int().positive().optional(),
    title: z.string().min(1),
    section: z.string().optional(),
    url: z.string().min(1),
    role: ReferenceRole,
    release: z.string().optional(),
    verified: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'verified must be a YYYY-MM-DD string'),
    placeholder: z.boolean().optional(),
    /** RFC number of the document that obsoletes this one (REF-07). */
    obsoleted_by: z.number().int().positive().optional(),
  })
  .superRefine((r, ctx) => {
    if (!r.url.startsWith('https://')) ctx.addIssue({ code: 'custom', path: ['url'], message: 'url must be https' });
    if (r.type === 'rfc') {
      if (r.id === undefined) ctx.addIssue({ code: 'custom', path: ['id'], message: 'an rfc reference needs an id' });
      else if (!new RegExp(`/rfc${r.id}(?:$|[#.])`).test(r.url)) {
        ctx.addIssue({ code: 'custom', path: ['url'], message: `rfc url must contain /rfc${r.id} followed by the end, #, or .` });
      }
    }
  });
export type Reference = z.infer<typeof ReferenceSchema>;
