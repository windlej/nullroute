import { z } from 'zod';
import { DomainSchema } from './domain.ts';
import { ConceptSchema } from './concept.ts';
import { PlatformViewSchema } from './platform-view.ts';
import { CardSchema } from './card.ts';
import { LabSchema } from './lab.ts';

/** Rendered body: HTML from the build-time Markdown renderer plus its H2 titles (CNT-08). */
const Body = { body_html: z.string(), sections: z.array(z.string()) };

export const BundleConceptSchema = ConceptSchema.safeExtend(Body);
export const BundlePlatformViewSchema = PlatformViewSchema.safeExtend(Body);

/** content.json. Only shipped platforms appear (PLT-02b). */
export const BundleSchema = z.strictObject({
  schemaVersion: z.literal(1),
  hash: z.string().min(1),
  has_fixtures: z.boolean(),
  domains: z.array(DomainSchema),
  concepts: z.array(BundleConceptSchema),
  platform_views: z.array(BundlePlatformViewSchema),
  cards: z.array(CardSchema),
  labs: z.array(LabSchema),
});
export type Bundle = z.infer<typeof BundleSchema>;
