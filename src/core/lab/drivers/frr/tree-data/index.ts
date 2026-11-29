import { parseSpec, type Tree } from '../tree.ts';
import * as exec from './exec.ts';
import * as config from './config.ts';
import * as configIf from './config-if.ts';
import type { Mode } from '../modes.ts';

export const trees: Record<Mode, Tree> = {
  exec: parseSpec(exec.spec, exec.meta),
  config: parseSpec(config.spec, config.meta),
  'config-if': parseSpec(configIf.spec, configIf.meta),
};
