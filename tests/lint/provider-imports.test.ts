// @vitest-environment node
import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

/**
 * T-002 / NFR-06b: comprueba que la regla de arquitectura realmente bloquea SDKs fuera de los adaptadores.
 * Si alguien relaja eslint.config.js, este test falla.
 */
const eslint = new ESLint({ cwd: process.cwd() });

async function lint(code: string, filePath: string) {
  const [result] = await eslint.lintText(code, { filePath });
  return (result?.messages ?? []).filter((m) => m.ruleId === 'no-restricted-imports');
}

// ESLint arranca en frío en el primer caso; con la máquina cargada pasa de los 5 s por defecto.
describe('regla de imports de proveedores', { timeout: 30_000 }, () => {
  it('features/ no puede importar firebase', async () => {
    const errors = await lint(
      "import { getFirestore } from 'firebase/firestore';\nexport const db = getFirestore;\n",
      'src/features/wishlist/useProposals.ts',
    );
    expect(errors).toHaveLength(1);
    expect(errors[0]?.message).toContain('src/adapters/');
  });

  it('adapters/ sí puede importar firebase', async () => {
    const errors = await lint(
      "import { getFirestore } from 'firebase/firestore';\nexport const db = getFirestore;\n",
      'src/adapters/firebase/init.ts',
    );
    expect(errors).toHaveLength(0);
  });

  it('domain/ no puede importar React ni capas superiores', async () => {
    const errors = await lint(
      "import { useState } from 'react';\nimport { x } from '@adapters/firebase/init';\nexport const a = [useState, x];\n",
      'src/domain/voting.ts',
    );
    expect(errors).toHaveLength(2);
  });
});
