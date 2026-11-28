// All UI copy lives here (VOX-05a). Simulator output lives with the simulator.

export interface Variant {
  themed: string;
  plain: string;
}

export interface LabelString extends Variant {
  kind: 'label';
}
export interface InstructionString extends Variant {
  kind: 'instruction';
}
export interface ErrorString {
  kind: 'error';
  what: Variant;
  where: Variant;
  fix: Variant;
}
export interface EmptyString {
  kind: 'empty';
  text: Variant;
  action: Variant;
}

export type StringEntry = LabelString | InstructionString | ErrorString | EmptyString;
export interface StringGroup {
  [key: string]: StringEntry | StringGroup;
}

export const strings = {
  app: {
    name: { kind: 'label', themed: 'NULL ROUTE', plain: 'Null Route' },
  },
  dial: {
    group: { kind: 'label', themed: 'Intensity', plain: 'Intensity' },
    plain: { kind: 'label', themed: 'Plain', plain: 'Plain' },
    print: { kind: 'label', themed: 'Print', plain: 'Print' },
    static: { kind: 'label', themed: 'Static', plain: 'Static' },
  },
  plainLabels: { kind: 'label', themed: 'Plain labels', plain: 'Plain labels' },
} satisfies StringGroup;
