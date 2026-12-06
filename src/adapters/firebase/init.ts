import { initializeApp, type FirebaseApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, type Auth } from 'firebase/auth';
import {
  connectFirestoreEmulator,
  initializeFirestore,
  memoryLocalCache,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore';
import type { FirebaseRuntimeConfig } from './config';

export interface FirebaseServices {
  app: FirebaseApp;
  db: Firestore;
  auth: Auth;
}

export interface InitOptions {
  /**
   * Caché persistente en IndexedDB compartida entre pestañas (ADR-002, ADR-004): la app abre y escribe
   * sin red y las escrituras sobreviven a cerrar la app. En Node (tests de integración) no hay IndexedDB,
   * así que ahí se usa caché en memoria, que conserva igual las escrituras pendientes mientras corre.
   */
  persistence: boolean;
  /** Nombre de la instancia; los tests usan uno distinto por archivo. */
  appName?: string;
}

/** Crea la app, Firestore y Auth, y los conecta al emulador si la configuración lo pide (T-007). */
export function initFirebase(config: FirebaseRuntimeConfig, opts: InitOptions): FirebaseServices {
  const app = initializeApp(config.options, opts.appName);
  const db = initializeFirestore(app, {
    localCache: opts.persistence
      ? persistentLocalCache({ tabManager: persistentMultipleTabManager() })
      : memoryLocalCache(),
  });
  const auth = getAuth(app);

  if (config.emulator) {
    const { host, firestorePort, authPort } = config.emulator;
    connectFirestoreEmulator(db, host, firestorePort);
    connectAuthEmulator(auth, `http://${host}:${authPort}`, { disableWarnings: true });
  }

  return { app, db, auth };
}
