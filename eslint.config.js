// @ts-check
import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const NOT_DETERMINISTIC =
  'Not guaranteed to give the same result on every browser; game rules use only basic arithmetic, ' +
  'Math.sqrt and the deterministic helpers in src/core (add one if missing). Constitution III.';

// Math functions whose results may differ between JavaScript engines (implementation-approximated).
const ENGINE_DEPENDENT_MATH = [
  'random',
  'sin',
  'cos',
  'tan',
  'asin',
  'acos',
  'atan',
  'atan2',
  'sinh',
  'cosh',
  'tanh',
  'asinh',
  'acosh',
  'atanh',
  'exp',
  'expm1',
  'log',
  'log1p',
  'log2',
  'log10',
  'pow',
  'cbrt',
  'hypot',
];

const ENGINE_FREE = 'Game rules are engine-free and run without a browser. Constitution III.';
const LAB_ONLY = 'The balance lab is a dev tool; the game never imports lab/.';
const RELAY_ONLY = 'The relay is a dev tool; the game never imports relay/.';
const NET_PURE =
  'The networking adapter has no engine, page or clock; time comes in as a parameter (specs/021-online-coop).';
const NET_GLOBALS = [
  'window',
  'document',
  'navigator',
  'localStorage',
  'Date',
  'performance',
  'setTimeout',
  'setInterval',
  'requestAnimationFrame',
].map((name) => ({ name, message: NET_PURE }));
const NO_CLOCK = 'Game rules count ticks; they never read the clock. Constitution III.';

export default defineConfig([
  globalIgnores([
    'dist/',
    // wrangler dev's bundle of the relay Worker (pnpm relay:worker).
    '**/.wrangler/',
    'coverage/',
    'playwright-report/',
    'test-results/',
    '.specify/',
    '.claude/',
    'specs/',
  ]),
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    files: ['src/**/*.ts'],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ['*.config.{js,ts}', 'tests/**/*.ts', 'lab/**/*.{ts,mjs}', 'relay/**/*.{ts,mjs}'],
    languageOptions: { globals: globals.node },
  },
  {
    // The balance lab (lab/) is a dev-only command; the game never imports it, so the bundle cannot
    // contain it (specs/008-balance-lab/research.md R1).
    files: ['src/**/*.ts'],
    ignores: ['src/core/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['**/lab', '**/lab/**'], message: LAB_ONLY },
            { group: ['**/relay', '**/relay/**'], message: RELAY_ONLY },
          ],
        },
      ],
    },
  },
  {
    // Deterministic, engine-free game rules: the same seed and inputs give the same state on every
    // browser, so runs replay exactly and online co-op can run the same simulation on each device.
    files: ['src/core/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['phaser', 'phaser/*'], message: ENGINE_FREE },
            { group: ['**/lab', '**/lab/**'], message: LAB_ONLY },
            { group: ['**/relay', '**/relay/**'], message: RELAY_ONLY },
            {
              group: ['**/scenes', '**/scenes/**', '**/render', '**/render/**'],
              message: ENGINE_FREE,
            },
            {
              group: [
                '**/input',
                '**/input/**',
                '**/debug',
                '**/debug/**',
                '**/net',
                '**/net/**',
                '**/audio',
                '**/audio/**',
                '**/save',
                '**/save/**',
              ],
              message: 'Adapters depend on the core, never the other way round. Constitution III.',
            },
          ],
        },
      ],
      'no-restricted-globals': [
        'error',
        { name: 'window', message: ENGINE_FREE },
        { name: 'document', message: ENGINE_FREE },
        { name: 'navigator', message: ENGINE_FREE },
        { name: 'localStorage', message: ENGINE_FREE },
        { name: 'fetch', message: ENGINE_FREE },
        { name: 'WebSocket', message: ENGINE_FREE },
        { name: 'crypto', message: 'Use the seeded RNG in src/core/rng.ts. Constitution III.' },
        { name: 'Date', message: NO_CLOCK },
        { name: 'performance', message: NO_CLOCK },
        { name: 'setTimeout', message: NO_CLOCK },
        { name: 'setInterval', message: NO_CLOCK },
        { name: 'requestAnimationFrame', message: NO_CLOCK },
      ],
      'no-restricted-properties': [
        'error',
        ...ENGINE_DEPENDENT_MATH.map((property) => ({
          object: 'Math',
          property,
          message: NOT_DETERMINISTIC,
        })),
      ],
      'no-restricted-syntax': [
        'error',
        { selector: "BinaryExpression[operator='**']", message: NOT_DETERMINISTIC },
        { selector: "AssignmentExpression[operator='**=']", message: NOT_DETERMINISTIC },
      ],
    },
  },
  {
    // The networking adapter (specs/021-online-coop plan.md): no engine, no page and no clock (time
    // comes in as a parameter), so the lockstep session and the coop service run in unit tests.
    // Only socket.ts touches WebSocket.
    files: ['src/net/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['phaser', 'phaser/*'], message: NET_PURE },
            {
              group: ['**/scenes', '**/scenes/**', '**/render', '**/render/**'],
              message: NET_PURE,
            },
            { group: ['**/lab', '**/lab/**'], message: LAB_ONLY },
            { group: ['**/relay', '**/relay/**'], message: RELAY_ONLY },
          ],
        },
      ],
      'no-restricted-globals': ['error', ...NET_GLOBALS],
    },
  },
  {
    files: ['src/net/**/*.ts'],
    ignores: ['src/net/socket.ts'],
    rules: {
      'no-restricted-globals': [
        'error',
        ...NET_GLOBALS,
        { name: 'WebSocket', message: 'Only src/net/socket.ts touches WebSocket.' },
      ],
    },
  },
]);
