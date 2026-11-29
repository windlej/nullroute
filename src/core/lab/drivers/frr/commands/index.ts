// Tier 1 FRR commands on the shared node state (T51c). Keyed by `<tree mode>:<canonical keywords>`.
import { configHandlers } from './config.ts';
import { showInterface, showIpRoute, showRunningConfig } from './show.ts';
import type { FrrHandler } from './types.ts';

export const handlers: Record<string, FrrHandler> = {
  'exec:show ip route': showIpRoute,
  'exec:show interface': showInterface,
  'exec:show running-config': showRunningConfig,
  ...configHandlers,
};
