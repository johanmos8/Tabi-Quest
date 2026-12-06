import { readFileSync } from 'node:fs';
import {
  assertFails,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { afterAll, beforeAll, describe, it } from 'vitest';

/**
 * T-008 · NFR-07: las reglas base niegan todo. Cada tarea que abra un camino agrega aquí su test
 * positivo y negativo (design §11). Corre con `pnpm test:emulator`.
 */
let env: RulesTestEnvironment;

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-tabi-quest-rules',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  });
});

afterAll(async () => {
  await env?.cleanup();
});

describe('firestore.rules · base que niega todo', () => {
  it('lectura anónima denegada', async () => {
    const db = env.unauthenticatedContext().firestore();
    await assertFails(db.doc('groups/g1').get());
    await assertFails(db.collection('groups').get());
  });

  it('un usuario autenticado tampoco lee nada todavía', async () => {
    const db = env.authenticatedContext('ana').firestore();
    await assertFails(db.doc('groups/g1').get());
    await assertFails(db.doc('meta/rates').get());
    // Su propio perfil sí (T-013, profile.rules.test.ts); el de otro, no.
    await assertFails(db.doc('users/beto').get());
  });

  it('nadie escribe', async () => {
    await assertFails(env.unauthenticatedContext().firestore().doc('groups/g1').set({ name: 'x' }));
    await assertFails(
      env.authenticatedContext('ana').firestore().doc('users/beto').set({ nickname: 'Ana' }),
    );
  });
});
