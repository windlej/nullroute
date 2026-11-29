import js from '@eslint/js';
import ts from 'typescript-eslint';
import svelte from 'eslint-plugin-svelte';
import globals from 'globals';

const dirs = (...names) => names.flatMap((n) => [`**/${n}`, `**/${n}/**`]);
const ban = (message, ...names) => ({
  'no-restricted-imports': ['error', { patterns: [{ group: names, message }] }],
});

const domGlobals = [
  'document', 'window', 'navigator', 'localStorage', 'sessionStorage', 'indexedDB',
  'location', 'history', 'fetch', 'XMLHttpRequest', 'WebSocket', 'Worker',
  'HTMLElement', 'Element', 'Node', 'Event', 'requestAnimationFrame',
  'cancelAnimationFrame', 'getComputedStyle', 'matchMedia', 'alert',
].map((name) => ({ name, message: 'core must not use DOM APIs (NFR-01b).' }));

export default ts.config(
  { ignores: ['dist/', 'node_modules/', 'playwright-report/', 'test-results/'] },
  js.configs.recommended,
  ...ts.configs.recommended,
  ...svelte.configs['flat/recommended'],
  {
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
  },
  {
    files: ['**/*.svelte', '**/*.svelte.ts'],
    languageOptions: { parserOptions: { parser: ts.parser } },
  },
  {
    // core: pure TypeScript (NFR-01b)
    files: ['src/core/**/*.ts', 'tests/fixtures/lint/core/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [...dirs('ui', 'scene', 'data', 'content'), 'three', 'three/*'],
              message: 'core imports nothing from ui, scene, data, src/content, or three (NFR-01b).',
            },
          ],
        },
      ],
      'no-restricted-globals': ['error', ...domGlobals],
    },
  },
  {
    files: ['src/data/**/*.ts', 'tests/fixtures/lint/data/**/*.ts'],
    rules: ban('data imports core only.', ...dirs('ui', 'scene', 'content')),
  },
  {
    files: ['src/content/**/*.ts'],
    rules: ban('src/content imports core only.', ...dirs('ui', 'scene', 'data')),
  },
  {
    files: ['scripts/**/*.ts', 'tests/fixtures/lint/scripts/**/*.ts'],
    rules: ban('scripts import core only.', ...dirs('ui', 'scene', 'data', 'content')),
  },
  {
    files: ['src/scene/**/*.ts', 'tests/fixtures/lint/scene/**/*.ts'],
    rules: {
      'no-restricted-imports': ['error', {
        patterns: [
          { group: dirs('ui', 'data', 'content'), message: 'scene imports types from core only.' },
          { group: ['**/core/lab/**', '!**/core/lab/runtime.ts'], message: 'scene reaches the simulator only through core/lab/runtime.ts (LAB-07).' },
        ],
      }],
    },
  },
  {
    // ui reaches the simulator only through the LabRuntime module (LAB-07)
    files: ['src/ui/**/*.ts', 'src/ui/**/*.svelte', 'tests/fixtures/lint/ui/**/*.ts'],
    rules: {
      'no-restricted-imports': ['error', {
        patterns: [
          { group: ['**/core/lab/**', '!**/core/lab/runtime.ts'], message: 'ui reaches the simulator only through core/lab/runtime.ts (LAB-07).' },
        ],
      }],
    },
  },
);
