import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'node_modules', 'legacy', 'scripts/.cache', 'src/data/sentences.json', 'src/styles/fonts'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['src/**/*.ts'],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ['*.config.{js,ts}', 'tests/**/*.ts', 'scripts/*.mjs'],
    languageOptions: { globals: globals.node },
  },
  prettier,
);
