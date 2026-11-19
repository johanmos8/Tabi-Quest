import type { FirebaseOptions } from 'firebase/app';

/**
 * Configuración de Firebase a partir de variables de entorno de Vite (T-007).
 * Sin proyecto real (antes de T-001) usa un proyecto `demo-*`, que solo existe en el emulador:
 * así se puede desarrollar y probar sin cuentas ni tarjeta.
 */
export const DEMO_PROJECT_ID = 'demo-tabi-quest';

export interface EmulatorConfig {
  host: string;
  firestorePort: number;
  authPort: number;
}

export interface FirebaseRuntimeConfig {
  options: FirebaseOptions;
  /** null en producción; con valor, todo va al emulador local. */
  emulator: EmulatorConfig | null;
}

export interface FirebaseEnv {
  VITE_FIREBASE_API_KEY?: string;
  VITE_FIREBASE_AUTH_DOMAIN?: string;
  VITE_FIREBASE_PROJECT_ID?: string;
  VITE_FIREBASE_APP_ID?: string;
  /** '1' fuerza el emulador aunque haya proyecto real (desarrollo local). */
  VITE_FIREBASE_EMULATOR?: string;
  VITE_FIREBASE_EMULATOR_HOST?: string;
}

export function readFirebaseConfig(env: FirebaseEnv): FirebaseRuntimeConfig {
  const projectId = env.VITE_FIREBASE_PROJECT_ID?.trim() || DEMO_PROJECT_ID;
  const isDemo = projectId.startsWith('demo-');
  const useEmulator = isDemo || env.VITE_FIREBASE_EMULATOR === '1';

  const options: FirebaseOptions = {
    projectId,
    // Un proyecto demo no valida la clave; el SDK solo exige que exista.
    apiKey: env.VITE_FIREBASE_API_KEY?.trim() || (isDemo ? 'demo-api-key' : ''),
    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN?.trim() || `${projectId}.firebaseapp.com`,
    ...(env.VITE_FIREBASE_APP_ID?.trim() && { appId: env.VITE_FIREBASE_APP_ID.trim() }),
  };

  if (!isDemo && !options.apiKey) {
    throw new Error(
      'Falta VITE_FIREBASE_API_KEY para el proyecto ' + projectId + '. Ver docs/setup.md.',
    );
  }

  return {
    options,
    emulator: useEmulator
      ? {
          host: env.VITE_FIREBASE_EMULATOR_HOST?.trim() || '127.0.0.1',
          firestorePort: 8080,
          authPort: 9099,
        }
      : null,
  };
}
