import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vitest/config';

const src = (p: string) => fileURLToPath(new URL(`./src/${p}`, import.meta.url));

/**
 * Tests que necesitan el emulador de Firebase (T-008, design §11): reglas e integración.
 * Se corren con `pnpm test:emulator`, que levanta el emulador, ejecuta esto y lo apaga.
 */
export default defineConfig({
  resolve: {
    alias: {
      '@domain': src('domain'),
      '@data': src('data'),
      '@adapters': src('adapters'),
    },
  },
  test: {
    environment: 'node',
    include: ['tests/rules/**/*.test.ts', 'tests/integration/**/*.test.ts'],
    testTimeout: 20_000,
    hookTimeout: 30_000,
    // Cada archivo usa su propio projectId, pero el emulador es uno solo: en serie es más predecible.
    fileParallelism: false,
  },
});
