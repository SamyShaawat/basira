import js from '@eslint/js'
import { defineConfig, globalIgnores } from 'eslint/config'
import tseslint from 'typescript-eslint'
import importRules from './import-rules.js'

export default defineConfig(
  globalIgnores(['out', 'release', 'test-results', 'playwright-report']),
  js.configs.recommended,
  tseslint.configs.recommendedTypeChecked,
  {
    files: ['**/*.{js,mjs,cjs}'],
    // Plain scripts belong to no TypeScript project.
    extends: [tseslint.configs.disableTypeChecked],
  },
  {
    files: ['**/*.{js,mjs}'],
    languageOptions: { sourceType: 'module' },
  },
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      // Named, because the project service finds only a file called tsconfig.json.
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.web.json'],
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      // React handlers may be async: they handle their own errors.
      '@typescript-eslint/no-misused-promises': ['error', { checksVoidReturn: { attributes: false } }],
      // Fakes and handlers are async to give back a promise, with or without an await.
      '@typescript-eslint/require-await': 'off',
      // A new member of a union must not fall through a switch unseen.
      '@typescript-eslint/switch-exhaustiveness-check': 'error',
    },
  },
  {
    files: ['{src,test,e2e,packaging,packaged}/**/*.{ts,tsx}'],
    // One job for each function: what is longer, more branched or deeper is split.
    rules: {
      'max-lines-per-function': ['error', { max: 120, skipBlankLines: true, skipComments: true }],
      complexity: ['error', 20],
      'max-depth': ['error', 4],
    },
  },
  {
    files: ['{test,e2e,packaged}/**/*.ts'],
    // page.evaluate and parsed JSON give any, and expect() takes methods without their object.
    rules: {
      '@typescript-eslint/no-unsafe-argument': 'off',
      '@typescript-eslint/no-unsafe-assignment': 'off',
      '@typescript-eslint/no-unsafe-call': 'off',
      '@typescript-eslint/no-unsafe-member-access': 'off',
      '@typescript-eslint/no-unsafe-return': 'off',
      '@typescript-eslint/unbound-method': 'off',
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    plugins: { local: { rules: { boundaries: importRules } } },
    rules: {
      'local/boundaries': 'error',
      // Both would bypass the sessions' request filters.
      'no-restricted-globals': [
        'error',
        { globals: ['fetch', 'WebSocket'], checkGlobalObject: true },
      ],
    },
  },
)
