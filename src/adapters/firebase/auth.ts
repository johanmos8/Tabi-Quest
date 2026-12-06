import {
  getRedirectResult,
  GoogleAuthProvider,
  isSignInWithEmailLink,
  onAuthStateChanged,
  sendSignInLinkToEmail,
  signInWithEmailLink,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import { clearIndexedDbPersistence, terminate } from 'firebase/firestore';
import { DataError, type AuthRepository, type DataErrorCode, type SessionUser } from '@data/index';
import type { FirebaseServices } from './init';

/** Códigos de Firebase Auth → `DataErrorCode`. La UI arma el mensaje según el código y el contexto. */
const AUTH_CODES: Record<string, DataErrorCode> = {
  'network-request-failed': 'unavailable',
  'too-many-requests': 'resource-exhausted',
  'quota-exceeded': 'resource-exhausted',
  'invalid-email': 'invalid-argument',
  'missing-email': 'invalid-argument',
  'invalid-action-code': 'invalid-argument',
  'expired-action-code': 'invalid-argument',
  'argument-error': 'invalid-argument',
  'user-disabled': 'permission-denied',
  'operation-not-allowed': 'permission-denied',
  'unauthorized-domain': 'permission-denied',
  'unauthorized-continue-uri': 'permission-denied',
};

/** Como `toDataError` de Firestore, pero para los códigos `auth/...`. */
export function toAuthError(error: unknown): DataError {
  const raw =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code).replace(/^auth\//, '')
      : '';
  const message = error instanceof Error ? error.message : String(error);
  return new DataError(AUTH_CODES[raw] ?? 'unknown', message, { cause: error });
}

function isUnsupportedEnvironment(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { code?: unknown }).code === 'auth/operation-not-supported-in-this-environment'
  );
}

function toSessionUser(user: User): SessionUser {
  return { uid: user.uid, email: user.email, displayName: user.displayName };
}

async function translated<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    throw toAuthError(error);
  }
}

/** Sesión sobre Firebase Auth (T-012, ADR-003). La persistencia por defecto (IndexedDB) cubre ACC-03.2. */
export function createFirebaseAuth({
  auth,
  db,
}: Pick<FirebaseServices, 'auth' | 'db'>): AuthRepository {
  return {
    subscribe(callbacks) {
      const stop = onAuthStateChanged(
        auth,
        (user) => callbacks.next(user ? toSessionUser(user) : null),
        (error) => callbacks.error?.(toAuthError(error)),
      );
      // Al volver de Google, un fallo (cuenta deshabilitada, dominio no autorizado…) solo aparece aquí.
      // Fuera del navegador (tests en Node) no hay redirección posible: ese caso no es un error.
      getRedirectResult(auth).catch((error: unknown) => {
        if (!isUnsupportedEnvironment(error)) callbacks.error?.(toAuthError(error));
      });
      return stop;
    },

    signInWithGoogle: () =>
      translated(async () => {
        const provider = new GoogleAuthProvider();
        // En un teléfono compartido, que la persona elija la cuenta en vez de entrar con la última.
        provider.setCustomParameters({ prompt: 'select_account' });
        await signInWithRedirect(auth, provider);
      }),

    sendEmailLink: (email, continueUrl) =>
      translated(() =>
        sendSignInLinkToEmail(auth, email, { url: continueUrl, handleCodeInApp: true }),
      ),

    isEmailLink: (url) => Promise.resolve(isSignInWithEmailLink(auth, url)),

    completeEmailLink: (email, url) =>
      translated(async () => toSessionUser((await signInWithEmailLink(auth, email, url)).user)),

    signOut: () =>
      translated(async () => {
        await signOut(auth);
        // design §4.2: los datos del grupo no se quedan en el teléfono. Con otra pestaña abierta la
        // caché sigue en uso y no se puede borrar: la sesión igual queda cerrada y las reglas impiden
        // leer nada más; la caché se borra en el próximo cierre de sesión con una sola pestaña.
        await terminate(db);
        await clearIndexedDbPersistence(db).catch(() => undefined);
      }),
  };
}
