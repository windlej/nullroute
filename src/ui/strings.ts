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
    settings: { kind: 'label', themed: 'Settings', plain: 'Settings' },
    grid: { kind: 'label', themed: 'Grid', plain: 'Concept list' },
    outages: { kind: 'label', themed: 'Outages', plain: 'Outages' },
    dashboard: { kind: 'label', themed: 'Dashboard', plain: 'Dashboard' },
    labs: { kind: 'label', themed: 'Labs', plain: 'Labs' },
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
  settings: {
    title: { kind: 'label', themed: 'Settings', plain: 'Settings' },
    reviewCap: { kind: 'label', themed: 'Reviews per day', plain: 'Reviews per day' },
    newCap: { kind: 'label', themed: 'New cards per day', plain: 'New cards per day' },
    rollover: { kind: 'label', themed: 'Study day starts at hour (0 to 23)', plain: 'Study day starts at hour (0 to 23)' },
    weightR: { kind: 'label', themed: 'Retrievability weight', plain: 'Retrievability weight' },
    weightL: { kind: 'label', themed: 'Lab weight', plain: 'Lab weight' },
    weightT: { kind: 'label', themed: 'Teach-back weight', plain: 'Teach-back weight' },
    weightsHeading: { kind: 'label', themed: 'Mastery weights', plain: 'Mastery weights' },
    example: { kind: 'label', themed: 'Mastery for R 0.9, L 1.0, T 0.5', plain: 'Mastery for R 0.9, L 1.0, T 0.5' },
    platformsHeading: { kind: 'label', themed: 'Enabled platforms', plain: 'Enabled platforms' },
    platformLinux: { kind: 'label', themed: 'Linux', plain: 'Linux' },
    platformFrr: { kind: 'label', themed: 'FRR', plain: 'FRR' },
    appearance: { kind: 'label', themed: 'Appearance', plain: 'Appearance' },
  },
  health: {
    healthy: { kind: 'label', themed: 'Healthy', plain: 'Healthy' },
    aging: { kind: 'label', themed: 'Aging', plain: 'Aging' },
    down: { kind: 'label', themed: 'Down', plain: 'Down' },
    locked: { kind: 'label', themed: 'Locked', plain: 'Locked' },
    unseen: { kind: 'label', themed: 'Unseen', plain: 'Unseen' },
  },
  grid: {
    title: { kind: 'label', themed: 'Grid', plain: 'Concept list' },
    caption: { kind: 'label', themed: 'Concepts with health, mastery, due cards, and prerequisite links', plain: 'Concepts with health, mastery, due cards, and prerequisite links' },
    concept: { kind: 'label', themed: 'Concept', plain: 'Concept' },
    domain: { kind: 'label', themed: 'Domain', plain: 'Domain' },
    stage: { kind: 'label', themed: 'Stage', plain: 'Stage' },
    health: { kind: 'label', themed: 'Health', plain: 'Health' },
    mastery: { kind: 'label', themed: 'Mastery', plain: 'Mastery' },
    due: { kind: 'label', themed: 'Due', plain: 'Due' },
    prerequisites: { kind: 'label', themed: 'Prerequisites', plain: 'Prerequisites' },
    none: { kind: 'label', themed: 'None', plain: 'None' },
    keys: { kind: 'instruction', themed: 'Arrow keys move between concepts. Enter opens the selected concept.', plain: 'Arrow keys move between concepts. Enter opens the selected concept.' },
    loading: { kind: 'label', themed: 'Loading content', plain: 'Loading content' },
    empty: {
      kind: 'empty',
      text: { themed: 'No concepts in the content bundle.', plain: 'No concepts in the content bundle.' },
      action: { themed: 'Add content under content/ and run npm run build:content', plain: 'Add content under content/ and run npm run build:content' },
    },
    loadError: {
      kind: 'error',
      what: { themed: 'The concept list failed to load.', plain: 'The concept list failed to load.' },
      where: { themed: 'Request for content.json or graph.json.', plain: 'Request for content.json or graph.json.' },
      fix: { themed: 'Run npm run build:content, then reload.', plain: 'Run npm run build:content, then reload.' },
    },
  },
  outages: {
    title: { kind: 'label', themed: 'Outages', plain: 'Outages' },
    count: { kind: 'label', themed: 'outages', plain: 'outages' },
    largest: { kind: 'label', themed: 'largest blast radius', plain: 'largest blast radius' },
    blast: { kind: 'label', themed: 'Blast radius', plain: 'Blast radius' },
    kindLink: { kind: 'label', themed: 'Link', plain: 'Link' },
    kindNode: { kind: 'label', themed: 'Node', plain: 'Node' },
    fix: { kind: 'label', themed: 'Fix paths', plain: 'Fix paths' },
    review: { kind: 'label', themed: 'Review due cards', plain: 'Review due cards' },
    lab: { kind: 'label', themed: 'Run lab', plain: 'Run lab' },
    teachback: { kind: 'label', themed: 'Redo teach-back', plain: 'Redo teach-back' },
    due: { kind: 'label', themed: 'due', plain: 'due' },
    empty: {
      kind: 'empty',
      text: { themed: 'No active outages.', plain: 'No active outages.' },
      action: { themed: 'Open the Grid', plain: 'Open the concept list' },
    },
    loadError: {
      kind: 'error',
      what: { themed: 'Outages failed to load.', plain: 'Outages failed to load.' },
      where: { themed: 'Request for content.json or graph.json.', plain: 'Request for content.json or graph.json.' },
      fix: { themed: 'Run npm run build:content, then reload.', plain: 'Run npm run build:content, then reload.' },
    },
  },
  dashboard: {
    title: { kind: 'label', themed: 'Dashboard', plain: 'Dashboard' },
    domains: { kind: 'label', themed: 'Mastery per domain', plain: 'Mastery per domain' },
    weakest: { kind: 'label', themed: 'Ten weakest concepts', plain: 'Ten weakest concepts' },
    streak: { kind: 'label', themed: 'Streak', plain: 'Streak' },
    days: { kind: 'label', themed: 'study days', plain: 'study days' },
    concepts: { kind: 'label', themed: 'concepts', plain: 'concepts' },
    weakestEmpty: {
      kind: 'empty',
      text: { themed: 'No reviewed concepts yet.', plain: 'No reviewed concepts yet.' },
      action: { themed: 'Open the review queue', plain: 'Open the review queue' },
    },
    loadError: {
      kind: 'error',
      what: { themed: 'The dashboard failed to load.', plain: 'The dashboard failed to load.' },
      where: { themed: 'Request for content.json or graph.json.', plain: 'Request for content.json or graph.json.' },
      fix: { themed: 'Run npm run build:content, then reload.', plain: 'Run npm run build:content, then reload.' },
    },
  },
  references: {
    heading: { kind: 'label', themed: 'References', plain: 'References' },
    primary: { kind: 'label', themed: 'Primary', plain: 'Primary' },
    reference: { kind: 'label', themed: 'Reference', plain: 'Reference' },
    further: { kind: 'label', themed: 'Further reading', plain: 'Further reading' },
    verified: { kind: 'label', themed: 'Verified', plain: 'Verified' },
    section: { kind: 'label', themed: 'Section', plain: 'Section' },
    placeholder: { kind: 'label', themed: 'Placeholder', plain: 'Placeholder' },
    source: { kind: 'label', themed: 'Source', plain: 'Source' },
  },
  zoom: {
    group: { kind: 'label', themed: 'Zoom level', plain: 'Zoom level' },
    all: { kind: 'label', themed: 'All domains', plain: 'All domains' },
    domain: { kind: 'label', themed: 'One domain', plain: 'One domain' },
    concept: { kind: 'label', themed: 'One concept', plain: 'One concept' },
    domainFilter: { kind: 'label', themed: 'Domain', plain: 'Domain' },
    shown: { kind: 'label', themed: 'concepts shown', plain: 'concepts shown' },
  },
  status: {
    group: { kind: 'label', themed: 'Status', plain: 'Status' },
    due: { kind: 'label', themed: 'DUE', plain: 'Due' },
    dueUnit: { kind: 'label', themed: 'cards', plain: 'cards' },
    outages: { kind: 'label', themed: 'OUTAGES', plain: 'Outages' },
    outagesUnit: { kind: 'label', themed: 'active', plain: 'active' },
    blast: { kind: 'label', themed: 'BLAST', plain: 'Largest blast radius' },
    blastUnit: { kind: 'label', themed: 'concepts', plain: 'concepts' },
    streak: { kind: 'label', themed: 'STREAK', plain: 'Streak' },
    streakUnit: { kind: 'label', themed: 'study days', plain: 'study days' },
  },
  concept: {
    whyItMatters: { kind: 'label', themed: 'Why it matters', plain: 'Why it matters' },
    labs: { kind: 'label', themed: 'Labs', plain: 'Labs' },
    platformViews: { kind: 'label', themed: 'Platform views', plain: 'Platform views' },
    prerequisites: { kind: 'label', themed: 'Prerequisites', plain: 'Prerequisites' },
    loading: { kind: 'label', themed: 'Loading content', plain: 'Loading content' },
    notFound: {
      kind: 'error',
      what: { themed: 'Concept not found.', plain: 'Concept not found.' },
      where: { themed: 'The address names a concept ID that is not in the content bundle.', plain: 'The address names a concept ID that is not in the content bundle.' },
      fix: { themed: 'Open the map and choose a concept from the list.', plain: 'Open the map and choose a concept from the list.' },
    },
  },
  teachback: {
    title: { kind: 'label', themed: 'Teach back', plain: 'Teach back' },
    link: { kind: 'label', themed: 'Teach back', plain: 'Teach back' },
    explanation: { kind: 'label', themed: 'Your explanation', plain: 'Your explanation' },
    prompt: { kind: 'instruction', themed: 'Explain the concept without notes, then show the rubric.', plain: 'Explain the concept without notes, then show the rubric.' },
    showRubric: { kind: 'label', themed: 'Show rubric', plain: 'Show rubric' },
    keyPoints: { kind: 'label', themed: 'Key points you stated', plain: 'Key points you stated' },
    misconceptions: { kind: 'label', themed: 'Misconceptions in your text', plain: 'Misconceptions in your text' },
    save: { kind: 'label', themed: 'Save teach-back', plain: 'Save teach-back' },
    score: { kind: 'label', themed: 'Score', plain: 'Score' },
    noRubric: {
      kind: 'empty',
      text: { themed: 'This concept has no rubric.', plain: 'This concept has no rubric.' },
      action: { themed: 'Back to the concept', plain: 'Back to the concept' },
    },
  },
  exportImport: {
    heading: { kind: 'label', themed: 'Export and import', plain: 'Export and import' },
    export: { kind: 'label', themed: 'Export progress', plain: 'Export progress' },
    import: { kind: 'label', themed: 'Import progress file', plain: 'Import progress file' },
    imported: { kind: 'label', themed: 'Rows imported', plain: 'Rows imported' },
    hashDiffers: { kind: 'label', themed: 'The file was made against different content. Progress for removed cards is kept and flagged.', plain: 'The file was made against different content. Progress for removed cards is kept and flagged.' },
    exportError: {
      kind: 'error',
      what: { themed: 'Export failed.', plain: 'Export failed.' },
      where: { themed: 'Reading content.json or the progress database.', plain: 'Reading content.json or the progress database.' },
      fix: { themed: 'Run npm run build:content, then reload and export again.', plain: 'Run npm run build:content, then reload and export again.' },
    },
    importError: {
      kind: 'error',
      what: { themed: 'Import failed.', plain: 'Import failed.' },
      where: { themed: 'The selected file.', plain: 'The selected file.' },
      fix: { themed: 'Choose a file made by Export progress. Existing progress is unchanged.', plain: 'Choose a file made by Export progress. Existing progress is unchanged.' },
    },
  },
  labs: {
    title: { kind: 'label', themed: 'Labs', plain: 'Labs' },
    loading: { kind: 'label', themed: 'Loading labs', plain: 'Loading labs' },
    name: { kind: 'label', themed: 'Lab', plain: 'Lab' },
    stage: { kind: 'label', themed: 'Stage', plain: 'Stage' },
    difficulty: { kind: 'label', themed: 'Difficulty', plain: 'Difficulty' },
    minutes: { kind: 'label', themed: 'Minutes', plain: 'Estimated minutes' },
    empty: {
      kind: 'empty',
      text: { themed: 'No labs in the content bundle.', plain: 'No labs in the content bundle.' },
      action: { themed: 'Open the Grid', plain: 'Open the concept list' },
    },
    loadError: {
      kind: 'error',
      what: { themed: 'Labs failed to load.', plain: 'Labs failed to load.' },
      where: { themed: 'Request for content.json.', plain: 'Request for content.json.' },
      fix: { themed: 'Run npm run build:content, then reload.', plain: 'Run npm run build:content, then reload.' },
    },
  },
  supported: {
    title: { kind: 'label', themed: 'Supported commands', plain: 'Supported commands' },
    loading: { kind: 'label', themed: 'Loading supported commands', plain: 'Loading supported commands' },
    status: { kind: 'label', themed: 'status', plain: 'Status' },
    versions: { kind: 'label', themed: 'Pinned versions', plain: 'Pinned versions' },
    linux: { kind: 'label', themed: 'Linux', plain: 'Linux' },
    frr: { kind: 'label', themed: 'FRR (vtysh)', plain: 'FRR (vtysh)' },
    note: { kind: 'label', themed: 'Any other command prints a not-simulated line.', plain: 'Any other command prints a not-simulated line.' },
    loadError: {
      kind: 'error',
      what: { themed: 'The supported-command list failed to load.', plain: 'The supported-command list failed to load.' },
      where: { themed: 'Request for supported.json.', plain: 'Request for supported.json.' },
      fix: { themed: 'Run npm run build, then reload.', plain: 'Run npm run build, then reload.' },
    },
  },
  lab: {
    loading: { kind: 'label', themed: 'Loading lab', plain: 'Loading lab' },
    notFound: {
      kind: 'error',
      what: { themed: 'No lab with this ID:', plain: 'No lab with this ID:' },
      where: { themed: 'The address names a lab that is not in the content bundle.', plain: 'The address names a lab that is not in the content bundle.' },
      fix: { themed: 'Open the lab from a concept page or check the address.', plain: 'Open the lab from a concept page or check the address.' },
    },
    stage: { kind: 'label', themed: 'Stage', plain: 'Stage' },
    minutes: { kind: 'label', themed: 'min', plain: 'minutes' },
    terminals: { kind: 'label', themed: 'Terminals', plain: 'Terminals' },
    terminalInput: { kind: 'label', themed: 'Command line', plain: 'Command line' },
    terminalOutput: { kind: 'label', themed: 'Terminal output', plain: 'Terminal output' },
    run: { kind: 'label', themed: 'Run', plain: 'Run' },
    objectives: { kind: 'label', themed: 'Objectives', plain: 'Objectives' },
    met: { kind: 'label', themed: 'Met', plain: 'Met' },
    notMet: { kind: 'label', themed: 'Not met', plain: 'Not met' },
    answer: { kind: 'label', themed: 'Answer', plain: 'Answer' },
    hints: { kind: 'label', themed: 'Hints', plain: 'Hints' },
    revealHint: { kind: 'label', themed: 'Reveal next hint', plain: 'Reveal next hint' },
    hintCost: { kind: 'label', themed: 'Each hint lowers the lab score by 0.1, to a floor of 0.4.', plain: 'Each hint lowers the lab score by 0.1, to a floor of 0.4.' },
    hintLevel: { kind: 'label', themed: 'Hint', plain: 'Hint' },
    reset: { kind: 'label', themed: 'Reset lab', plain: 'Reset lab' },
    resetNote: { kind: 'label', themed: 'Reset restores the starting state and clears the terminals. Hints stay revealed.', plain: 'Reset restores the starting state and clears the terminals. Hints stay revealed.' },
    complete: { kind: 'label', themed: 'All objectives met. Run recorded.', plain: 'All objectives met. Run recorded.' },
    walkthrough: { kind: 'label', themed: 'Walkthrough', plain: 'Walkthrough' },
    story: { kind: 'label', themed: 'Ticket', plain: 'Ticket' },
    topology: { kind: 'label', themed: 'Topology', plain: 'Topology' },
    topologyLabel: { kind: 'label', themed: 'Lab topology, nodes and links', plain: 'Lab topology, nodes and links' },
    scene3d: { kind: 'label', themed: '3D view', plain: '3D view' },
    trace: { kind: 'label', themed: 'Packet trace', plain: 'Packet trace' },
    traceNote: { kind: 'label', themed: 'Every hop of every command, in order. The topology views show the same hops.', plain: 'Every hop of every command, in order. The topology views show the same hops.' },
    traceEmpty: {
      kind: 'empty',
      text: { themed: 'No packets yet.', plain: 'No packets yet.' },
      action: { themed: 'Run ping -c 1 followed by an address.', plain: 'Run ping -c 1 followed by an address.' },
    },
    traceDrop: { kind: 'label', themed: 'Dropped at', plain: 'Dropped at' },
    drop: {
      no_route: { kind: 'label', themed: 'No route', plain: 'No route' },
      arp_failed: { kind: 'label', themed: 'ARP got no answer', plain: 'ARP got no answer' },
      ttl_expired: { kind: 'label', themed: 'TTL expired', plain: 'TTL expired' },
      link_down: { kind: 'label', themed: 'Link down', plain: 'Link down' },
      forwarding_off: { kind: 'label', themed: 'Forwarding off', plain: 'Forwarding off' },
      vlan_mismatch: { kind: 'label', themed: 'VLAN mismatch', plain: 'VLAN mismatch' },
      filtered_drop: { kind: 'label', themed: 'Filtered, dropped', plain: 'Filtered, dropped' },
      filtered_reject: { kind: 'label', themed: 'Filtered, rejected', plain: 'Filtered, rejected' },
      port_closed: { kind: 'label', themed: 'Port closed', plain: 'Port closed' },
      mtu_exceeded: { kind: 'label', themed: 'MTU exceeded', plain: 'MTU exceeded' },
    },
  },
  plainLabels: { kind: 'label', themed: 'Plain labels', plain: 'Plain labels' },
} satisfies StringGroup;
