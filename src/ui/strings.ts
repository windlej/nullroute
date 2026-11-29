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
  nav: {
    home: { kind: 'label', themed: 'Home', plain: 'Home' },
    review: { kind: 'label', themed: 'Review queue', plain: 'Review' },
  },
  review: {
    title: { kind: 'label', themed: 'Review queue', plain: 'Review' },
    progress: { kind: 'label', themed: 'Card', plain: 'Card' },
    of: { kind: 'label', themed: 'of', plain: 'of' },
    newTag: { kind: 'label', themed: 'New', plain: 'New' },
    typeRecall: { kind: 'label', themed: 'Recall', plain: 'Recall' },
    typePredict: { kind: 'label', themed: 'Predict the output', plain: 'Predict the output' },
    typeTroubleshoot: { kind: 'label', themed: 'Troubleshoot', plain: 'Troubleshoot' },
    answer: { kind: 'label', themed: 'Answer', plain: 'Answer' },
    prediction: { kind: 'label', themed: 'Your prediction (optional)', plain: 'Your prediction (optional)' },
    reveal: { kind: 'label', themed: 'Show answer', plain: 'Show answer' },
    step: { kind: 'label', themed: 'Step', plain: 'Step' },
    revealStep: { kind: 'label', themed: 'Show step', plain: 'Show step' },
    nextStep: { kind: 'label', themed: 'Next step', plain: 'Next step' },
    confidence: { kind: 'label', themed: 'Confidence before answering (optional)', plain: 'Confidence before answering (optional)' },
    confidenceClear: { kind: 'label', themed: 'No rating', plain: 'No rating' },
    rate: { kind: 'label', themed: 'Rate your recall', plain: 'Rate your recall' },
    again: { kind: 'label', themed: 'Again', plain: 'Again' },
    hard: { kind: 'label', themed: 'Hard', plain: 'Hard' },
    good: { kind: 'label', themed: 'Good', plain: 'Good' },
    easy: { kind: 'label', themed: 'Easy', plain: 'Easy' },
    loading: { kind: 'label', themed: 'Loading content', plain: 'Loading content' },
    empty: {
      kind: 'empty',
      text: { themed: 'No cards due and no new cards.', plain: 'No cards due and no new cards.' },
      action: { themed: 'Return home', plain: 'Return home' },
    },
    loadError: {
      kind: 'error',
      what: { themed: 'Content failed to load.', plain: 'Content failed to load.' },
      where: { themed: 'Request for content.json.', plain: 'Request for content.json.' },
      fix: { themed: 'Run npm run build:content, then reload.', plain: 'Run npm run build:content, then reload.' },
    },
  },
  plainLabels: { kind: 'label', themed: 'Plain labels', plain: 'Plain labels' },
} satisfies StringGroup;
