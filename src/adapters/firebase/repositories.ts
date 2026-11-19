import { doc } from 'firebase/firestore';
import { parseRates, type Repositories } from '@data/index';
import { readFirebaseConfig, type FirebaseEnv } from './config';
import { initFirebase, type FirebaseServices, type InitOptions } from './init';
import { subscribeDoc } from './subscribe';

/** Implementaciones de los repositorios sobre Firestore. */
export function createFirebaseRepositories({ db }: Pick<FirebaseServices, 'db'>): Repositories {
  return {
    rates: {
      subscribe: (callbacks) =>
        subscribeDoc(doc(db, 'meta', 'rates'), (snap) => parseRates(snap.data()), callbacks),
    },
  };
}

/**
 * Punto de entrada del chunk de Firebase: `src/app/container.ts` lo importa con `import()` la primera
 * vez que un repositorio se usa, así el SDK no pesa en el JS inicial (NFR-03).
 */
export function connectFirebase(
  env: FirebaseEnv,
  opts: InitOptions = { persistence: true },
): Repositories {
  return createFirebaseRepositories(initFirebase(readFirebaseConfig(env), opts));
}
