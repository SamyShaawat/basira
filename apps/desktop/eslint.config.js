import js from '@eslint/js'
import { defineConfig, globalIgnores } from 'eslint/config'
import tseslint from 'typescript-eslint'
import importRules from './import-rules.js'

export default defineConfig(
  globalIgnores(['out', 'test-results', 'playwright-report']),
  js.configs.recommended,
  tseslint.configs.recommended,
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
  {
    files: ['*.js'],
    languageOptions: { sourceType: 'module' },
  },
)
