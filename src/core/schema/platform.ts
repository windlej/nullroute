import { z } from 'zod';

/** Every platform the schema accepts (PLT-02a). Only ShippedPlatform has drivers and UI. */
export const SchemaPlatform = z.enum(['linux', 'frr', 'ios', 'junos', 'fortios']);
export type SchemaPlatform = z.infer<typeof SchemaPlatform>;

/** Platforms shipped in the initial build (PLT-01). */
export const ShippedPlatform = z.enum(['linux', 'frr']);
export type ShippedPlatform = z.infer<typeof ShippedPlatform>;

export const NodeType = z.enum(['router', 'switch', 'host', 'server', 'firewall']);
export type NodeType = z.infer<typeof NodeType>;
