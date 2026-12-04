import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import { readabilityPlugins, readabilityRules } from './scripts/readability.mjs';

export default [
  {
    ignores: [
      'node_modules/**',
      'package/**',
      'dist/**',
      'esm/**',
      'es/**',
      'coverage/**',
      'artifacts/**',
      'vendor/**',
      '**/.tmp/**',
      '**/temp/**',
      'nbproject/**',
      '.build-*/**',
      '.package-*/**',
      '**/*.min.js',
      '**/*.map'
    ]
  },
  {
    ...js.configs.recommended,
    files: ['**/*.{js,cjs,mjs,jsx}'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'commonjs',
      globals: globals.node,
      parserOptions: { ecmaFeatures: { jsx: true } }
    },
    rules: {
      ...js.configs.recommended.rules,
      'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none', varsIgnorePattern: '^_' }]
    }
  },
  { files: ['**/*.mjs'], languageOptions: { sourceType: 'module' } },
  { files: ['test/browser/**/*.js'], languageOptions: { sourceType: 'script', globals: globals.browser } },
  ...tseslint.configs.recommended.map((config) => ({ ...config, files: ['**/*.{ts,cts,mts,tsx}'] })),
  // Public declarations and compiler fixtures retain their intentional API types and import-equals forms.
  {
    files: ['**/*.d.{ts,cts,mts}', 'test/**/*.{ts,cts,mts,tsx}'],
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-require-imports': ['error', { allowAsImport: true }]
    }
  },
  // Compiler fixtures assert type acceptance/rejection without necessarily reading each binding at runtime.
  {
    files: ['test/**/*.{ts,cts,mts,tsx}', 'types/**/*.d.{ts,cts,mts}', '**/*.d.{ts,cts,mts}'],
    rules: { '@typescript-eslint/no-unused-vars': 'off', '@typescript-eslint/no-empty-object-type': 'off' }
  },
  // Boxed-value contracts, explicit receiver checks and ambient/browser fixtures are intentional.
  { files: ['test/browser/worker.js'], languageOptions: { globals: { ...globals.worker, goLogs: 'readonly' } } },
  { files: ['test/types/*.ts'], rules: { '@typescript-eslint/no-this-alias': 'off' } },
  {
    name: 'go-logs/readability',
    files: ['**/*.{js,cjs,mjs,jsx,ts,cts,mts,tsx}'],
    plugins: readabilityPlugins,
    rules: readabilityRules
  },
  // This byte-identical canonical checker has an external owner; retain its correctness checks.
  {
    files: ['scripts/lib/check-library-readme.cjs'],
    rules: {
      'jsdoc/lines-before-block': 'off',
      '@stylistic/padding-line-between-statements': 'off'
    }
  }
];
