import { doc } from 'firebase/firestore';
import { parseRates, type Repositories } from '@data/index';
import { createFirebaseAuth } from './auth';
import { readFirebaseConfig, type FirebaseEnv } from './config';
import { createFirestoreDecisions } from './decisions';
import { createFirestoreFeed } from './feed';
import { createFirestoreGroups } from './groups';
import { initFirebase, type FirebaseServices, type InitOptions } from './init';
import { createFirestoreProfiles } from './profile';
import { createFirestoreProposals } from './proposals';
import { subscribeDoc } from './subscribe';

/** Implementaciones de los repositorios sobre Firestore. */
export function createFirebaseRepositories({
  db,
  auth,
}: Pick<FirebaseServices, 'db' | 'auth'>): Repositories {
  return {
    auth: createFirebaseAuth({ auth, db }),
    profiles: createFirestoreProfiles(db),
    rates: {
      subscribe: (callbacks) =>
        subscribeDoc(doc(db, 'meta', 'rates'), (snap) => parseRates(snap.data()), callbacks),
    },
    groups: createFirestoreGroups(db),
    proposals: createFirestoreProposals(db),
    decisions: createFirestoreDecisions(db),
    feed: createFirestoreFeed(db),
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
