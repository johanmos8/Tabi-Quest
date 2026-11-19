import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import tseslint from 'typescript-eslint';

/**
 * NFR-06b / design §1 principio 4:
 * los SDKs de proveedores solo se importan dentro de src/adapters/**.
 * Si cambia un proveedor, solo cambia su adaptador.
 */
export const PROVIDER_SDKS = [
  {
    regex: '^@?firebase(/|$)',
    message: 'Usa un repositorio de @data; Firebase solo vive en src/adapters/.',
  },
  {
    regex: '^(maplibre-gl|pmtiles)(/|$)',
    message: 'Usa MapAdapter; MapLibre solo vive en src/adapters/.',
  },
  {
    regex: '^@?cloudinary(/|$)',
    message: 'Usa PhotoStorage; Cloudinary solo vive en src/adapters/.',
  },
];

export default tseslint.config(
  {
    ignores: ['dist', 'dev-dist', 'coverage', 'playwright-report', 'test-results', 'node_modules'],
  },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    languageOptions: { ecmaVersion: 2023, globals: globals.browser },
    plugins: { 'react-hooks': reactHooks, 'react-refresh': reactRefresh },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
      'no-restricted-imports': ['error', { patterns: PROVIDER_SDKS }],
    },
  },
  {
    // Los adaptadores sí pueden importar SDKs; también los tests que los ejercitan contra el emulador.
    files: ['src/adapters/**/*.{ts,tsx}', 'tests/rules/**/*.ts', 'tests/integration/**/*.ts'],
    rules: { 'no-restricted-imports': 'off' },
  },
  {
    // El dominio es TypeScript puro: ni React ni proveedores.
    files: ['src/domain/**/*.ts'],
    ignores: ['src/domain/**/*.test.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            ...PROVIDER_SDKS,
            { regex: '^react(-dom)?(/|$)', message: 'El dominio no depende de React.' },
            {
              regex: '^@(adapters|features|ui|app)/',
              message: 'El dominio no depende de capas superiores.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['*.config.{js,ts}', 'scripts/**/*.{js,mjs}', 'tests/**/*.ts'],
    languageOptions: { globals: globals.node },
  },
);
