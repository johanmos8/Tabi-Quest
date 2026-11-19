import { initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import {
  disableNetwork,
  doc,
  enableNetwork,
  getDocFromCache,
  getDocFromServer,
  setDoc,
  terminate,
  waitForPendingWrites,
} from 'firebase/firestore';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Rates } from '../../src/domain/money';
import { DataError } from '../../src/data/subscription';
import { readFirebaseConfig } from '../../src/adapters/firebase/config';
import { initFirebase, type FirebaseServices } from '../../src/adapters/firebase/init';
import { createFirebaseRepositories } from '../../src/adapters/firebase/repositories';
import { subscribeDoc } from '../../src/adapters/firebase/subscribe';

/**
 * T-007: el adaptador real contra el emulador. Escribe sin red, lee de la caché, reconecta y confirma
 * que llegó al servidor (ADR-002, OFF-01.3). Corre con `pnpm test:emulator`.
 *
 * Las reglas de este archivo son SOLO de prueba (proyecto propio): abren `sandbox/` y `meta/rates`
 * para ejercitar el adaptador. Las reglas reales están en firestore.rules y se prueban en tests/rules.
 */
const PROJECT_ID = 'demo-tabi-quest-it';
const TEST_RULES = `
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /sandbox/{id} { allow read, write: if true; }
    match /meta/rates { allow read: if true; }
  }
}`;

let env: RulesTestEnvironment;
let firebase: FirebaseServices;

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: { rules: TEST_RULES },
  });
  await env.clearFirestore();
  const host = process.env.FIRESTORE_EMULATOR_HOST?.split(':')[0] ?? '127.0.0.1';
  firebase = initFirebase(
    readFirebaseConfig({
      VITE_FIREBASE_PROJECT_ID: PROJECT_ID,
      VITE_FIREBASE_EMULATOR_HOST: host,
    }),
    { persistence: false, appName: 'integration' },
  );
});

afterAll(async () => {
  if (firebase) await terminate(firebase.db);
  await env?.cleanup();
});

describe('adaptador Firebase · offline', () => {
  it('escribe sin red, lee de la caché, reconecta y confirma en el servidor', async () => {
    const ref = doc(firebase.db, 'sandbox', 'propuesta-offline');

    await disableNetwork(firebase.db);
    // Sin red, setDoc no resuelve hasta que el servidor confirme: no se espera aquí.
    const write = setDoc(ref, { title: 'Fushimi Inari al amanecer', costJpy: 0 });

    const cached = await getDocFromCache(ref);
    expect(cached.exists()).toBe(true);
    expect(cached.data()).toEqual({ title: 'Fushimi Inari al amanecer', costJpy: 0 });
    expect(cached.metadata.hasPendingWrites).toBe(true);

    await enableNetwork(firebase.db);
    await write;
    await waitForPendingWrites(firebase.db);

    const server = await getDocFromServer(ref);
    expect(server.data()).toEqual({ title: 'Fushimi Inari al amanecer', costJpy: 0 });

    // Confirmación independiente del cliente: leído con privilegios de administrador.
    await env.withSecurityRulesDisabled(async (ctx) => {
      const snap = await ctx.firestore().doc('sandbox/propuesta-offline').get();
      expect(snap.data()).toEqual({ title: 'Fushimi Inari al amanecer', costJpy: 0 });
    });
  });
});

describe('adaptador Firebase · subscribe', () => {
  it('RatesRepository emite las tasas y se puede cancelar', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await ctx.firestore().doc('meta/rates').set({
        jpyToCop: 27,
        jpyToUsd: 0.0066,
        fetchedAt: '2026-11-19T07:00:00Z',
      });
    });

    const repos = createFirebaseRepositories(firebase);
    const value = await new Promise<Rates | null>((resolve, reject) => {
      const stop = repos.rates.subscribe({
        next: (rates) => {
          if (rates) {
            stop();
            resolve(rates);
          }
        },
        error: reject,
      });
    });
    expect(value).toEqual({ jpyToCop: 27, jpyToUsd: 0.0066, fetchedAt: '2026-11-19T07:00:00Z' });
  });

  it('un documento prohibido llega como DataError "permission-denied"', async () => {
    const error = await new Promise<DataError>((resolve) => {
      subscribeDoc(doc(firebase.db, 'secreto', 'x'), (s) => s.data(), {
        next: () => {},
        error: resolve,
      });
    });
    expect(error).toBeInstanceOf(DataError);
    expect(error.code).toBe('permission-denied');
  });
});
